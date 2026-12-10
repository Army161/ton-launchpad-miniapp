// QRECON Network — TON Cross-Chain Exposure Oracle (Tier 2 #8, ADR-016).
//
// Readiness: testnet (hybrid-classical-bridge-sig).
// Never deploy to mainnet without external audit and explicit founder
// "MAINNET GO-LIVE APPROVED".
//
// Trust boundary & cryptography:
// - QRECON Chain anchors exposure attestations and Canary Siren alerts under
//   NIST FIPS 204 ML-DSA-65. Because TVM does not expose native lattice
//   verification opcodes, this contract verifies a t-of-n quorum of registered
//   Ed25519 (FIPS 186-5) validator bridge keys via native CHKSIGNU
//   (`checkSignature`) over a domain-separated, contract-bound SHA-256 digest.
// - Every attestation inclusion check uses 0x00 / 0x01 domain-separated SHA-256
//   Merkle hashing (mitigating CVE-2012-2459 second-preimage & odd-node
//   duplication attacks).
// - Completely standalone from LaunchpadFactory / LaunchpadJetton / JettonWallet;
//   V1 launchpad economics and contracts are untouched.

const ORACLE_MIN_STORAGE: Int = ton("0.05");
const UPDATE_MIN_GAS: Int = ton("0.05");
const GUARDIAN_MIN_GAS: Int = ton("0.02");

// TVM's first 10 CHKSIGNU calls sit in the low-gas tier; capping signers at 10
// bounds update gas deterministically while supporting up to 7-of-10 quorums.
const MAX_SIGNERS: Int = 10;
const MIN_THRESHOLD: Int = 2;

// Staleness TTL bounds: 1 minute to 24 hours (recommended default: 3600 s).
const MIN_MAX_AGE: Int = 60;
const MAX_MAX_AGE: Int = 86400;

// Reject oracle timestamps too far ahead of TON block time (prevents freezing
// freshness artificially with a future-dated issuedAt).
const MAX_FUTURE_SKEW: Int = 300;

// Supports up to 2^32 (~4.29B) leaves per epoch while bounding getter gas.
const MAX_MERKLE_DEPTH: Int = 32;

// Explicit integer bounds for safe init & fail-closed getter input validation.
const MIN_INT32: Int = -2147483648;
const MAX_INT32: Int = 2147483647;
const MAX_UINT256: Int = 0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff;
const MAX_UINT64: Int = 0xffffffffffffffff;

// ASCII grade bytes: 'A', 'B', 'C', 'D', 'F', 'U' (inconclusive).
const GRADE_A: Int = 65;
const GRADE_B: Int = 66;
const GRADE_C: Int = 67;
const GRADE_D: Int = 68;
const GRADE_F: Int = 70;
const GRADE_U: Int = 85;

// ─── Messages (0x514fxxxx = "QO" QRECON Oracle, disjoint from LP & QB) ───────

// Permissionless submission of a quorum-signed QRECON epoch root.
// `signatures` maps signerIndex (0..signerCount-1) -> Cell(512-bit Ed25519 sig).
message(0x514f0001) UpdateOracleRoot {
    queryId: Int as uint64;
    epoch: Int as uint64;
    qreconHeight: Int as uint64;
    attestationRoot: Int as uint256;
    canaryAlertBitmap: Int as uint64;
    issuedAt: Int as uint64;
    signatures: map<Int as uint8, Cell>;
}

// Guardian-only emergency pause circuit breaker (cannot forge roots).
message(0x514f0002) PauseOracle {
    queryId: Int as uint64;
}

// Guardian-only resume after upstream recovery.
message(0x514f0003) UnpauseOracle {
    queryId: Int as uint64;
}

// ─── External-out events ─────────────────────────────────────────────────────

message(0x514f0101) OracleRootUpdatedEvent {
    queryId: Int as uint64;
    epoch: Int as uint64;
    qreconHeight: Int as uint64;
    attestationRoot: Int as uint256;
    canaryAlertBitmap: Int as uint64;
    issuedAt: Int as uint64;
    validSignatures: Int as uint8;
}

message(0x514f0102) OraclePausedEvent {
    queryId: Int as uint64;
    pausedAt: Int as uint64;
}

message(0x514f0103) OracleUnpausedEvent {
    queryId: Int as uint64;
    unpausedAt: Int as uint64;
}

// ─── Getter structs ──────────────────────────────────────────────────────────

struct OracleInfo {
    networkId: Int as int32;
    guardian: Address;
    threshold: Int as uint8;
    signerCount: Int as uint8;
    maxAge: Int as uint32;
    paused: Bool;
    hasRoot: Bool;
    epoch: Int as uint64;
    qreconHeight: Int as uint64;
    attestationRoot: Int as uint256;
    canaryAlertBitmap: Int as uint64;
    issuedAt: Int as uint64;
    updatedAt: Int as uint64;
}

// Safe cell parser using TVM XCTOS so exotic cells (PrunedBranch, Library,
// MerkleProof, MerkleUpdate) are detected cleanly instead of throwing exit 9
// inside ordinary CTOS (`beginParse()`).
struct ParsedCellRaw {
    slice: Slice;
    isExotic: Bool;
}

asm fun parseCellExoticSafe(c: Cell): ParsedCellRaw { XCTOS }

// ─── Pure cryptographic helpers ──────────────────────────────────────────────

// Validates exposure score [0, 100] and deterministic grade band mapping:
// A: 0-19, B: 20-39, C: 40-59, D: 60-79, F: 80-100, U: inconclusive.
fun isValidScoreGrade(score: Int, grade: Int): Bool {
    if (score < 0 || score > 100) {
        return false;
    }
    if (grade == GRADE_U) {
        return true;
    }
    if (grade == GRADE_A) {
        return score <= 19;
    }
    if (grade == GRADE_B) {
        return score >= 20 && score <= 39;
    }
    if (grade == GRADE_C) {
        return score >= 40 && score <= 59;
    }
    if (grade == GRADE_D) {
        return score >= 60 && score <= 79;
    }
    if (grade == GRADE_F) {
        return score >= 80 && score <= 100;
    }
    return false;
}

// Domain-separated SHA-256 leaf hash (57 bytes = 456 bits, 0x00 leaf prefix):
//   0x00 || "qrecon:v2:leaf" || addressHash(32B) || score(1B) || grade(1B) || attestationTimestamp(8B)
fun computeExposureLeafHash(
    addressHash: Int,
    score: Int,
    grade: Int,
    attestationTimestamp: Int,
): Int {
    return beginCell()
        .storeUint(0x00, 8)
        .storeSlice("qrecon:v2:leaf".asSlice())
        .storeUint(addressHash, 256)
        .storeUint(score, 8)
        .storeUint(grade, 8)
        .storeUint(attestationTimestamp, 64)
        .asSlice()
        .hashData();
}

// Domain-separated SHA-256 internal node hash (65 bytes = 520 bits, 0x01 node prefix):
//   0x01 || left(32B) || right(32B)
fun computeMerkleNodeHash(left: Int, right: Int): Int {
    return beginCell()
        .storeUint(0x01, 8)
        .storeUint(left, 256)
        .storeUint(right, 256)
        .asSlice()
        .hashData();
}

// Canonical domain-separated, network- & contract-bound SHA-256 digest (121 bytes = 968 bits):
//   "qrecon:v2:oracle:ton" (20B)
//   || networkId (int32, 4B — TON global ID: -3 testnet, -239 mainnet)
//   || workchain (int8, 1B)
//   || contractAddressHash (uint256, 32B)
//   || epoch (uint64, 8B)
//   || qreconHeight (uint64, 8B)
//   || attestationRoot (uint256, 32B)
//   || canaryAlertBitmap (uint64, 8B)
//   || issuedAt (uint64, 8B)
// Binding (networkId, workchain, contractAddressHash) guarantees cross-network
// (TON testnet <-> mainnet) and cross-instance signature replay is impossible
// even when identical guardians and validator keys are deployed on both networks.
fun computeOracleSigningHash(
    networkId: Int,
    oracleAddress: Address,
    epoch: Int,
    qreconHeight: Int,
    attestationRoot: Int,
    canaryAlertBitmap: Int,
    issuedAt: Int,
): Int {
    let std: StdAddress = parseStdAddress(oracleAddress.asSlice());
    return beginCell()
        .storeSlice("qrecon:v2:oracle:ton".asSlice())
        .storeInt(networkId, 32)
        .storeInt(std.workchain, 8)
        .storeUint(std.address, 256)
        .storeUint(epoch, 64)
        .storeUint(qreconHeight, 64)
        .storeUint(attestationRoot, 256)
        .storeUint(canaryAlertBitmap, 64)
        .storeUint(issuedAt, 64)
        .asSlice()
        .hashData();
}

// ─── Contract ────────────────────────────────────────────────────────────────

contract ExposureOracle {
    networkId: Int as int32;
    guardian: Address;
    threshold: Int as uint8;
    signerCount: Int as uint8;
    maxAge: Int as uint32;
    signers: map<Int as uint8, Int as uint256>;
    paused: Bool;
    hasRoot: Bool;
    epoch: Int as uint64;
    qreconHeight: Int as uint64;
    attestationRoot: Int as uint256;
    canaryAlertBitmap: Int as uint64;
    issuedAt: Int as uint64;
    updatedAt: Int as uint64;

    init(
        networkId: Int,
        guardian: Address,
        threshold: Int,
        signerCount: Int,
        maxAge: Int,
        initialSigners: map<Int as uint8, Int as uint256>,
    ) {
        require(networkId != 0 && networkId >= MIN_INT32 && networkId <= MAX_INT32, "Invalid networkId");
        let guardianStd: StdAddress = parseStdAddress(guardian.asSlice());
        require(guardianStd.address != 0, "Invalid guardian");
        require(threshold >= MIN_THRESHOLD, "Threshold must be at least 2");
        require(signerCount >= threshold, "Signer count below threshold");
        require(signerCount <= MAX_SIGNERS, "Too many signers");
        require(maxAge >= MIN_MAX_AGE && maxAge <= MAX_MAX_AGE, "Invalid maxAge");

        // Rebuild a clean, dense signer map [0..signerCount-1] and reject
        // missing, zero, or duplicate public keys.
        let cleanSigners: map<Int as uint8, Int as uint256> = emptyMap();
        let i: Int = 0;
        while (i < signerCount) {
            let pkOpt: Int? = initialSigners.get(i);
            require(pkOpt != null, "Missing signer key");
            let pk: Int = pkOpt!!;
            require(pk != 0, "Zero signer key");

            let j: Int = 0;
            while (j < i) {
                require(cleanSigners.get(j)!! != pk, "Duplicate signer key");
                j += 1;
            }
            cleanSigners.set(i, pk);
            i += 1;
        }

        self.networkId = networkId;
        self.guardian = guardian;
        self.threshold = threshold;
        self.signerCount = signerCount;
        self.maxAge = maxAge;
        self.signers = cleanSigners;
        self.paused = false;
        self.hasRoot = false;
        self.epoch = 0;
        self.qreconHeight = 0;
        self.attestationRoot = 0;
        self.canaryAlertBitmap = 0;
        self.issuedAt = 0;
        self.updatedAt = 0;
    }

    // Deploy and storage-rent top-ups.
    receive() {}

    receive(msg: UpdateOracleRoot) {
        let ctx: Context = context();
        require(!self.paused, "Oracle is paused");
        require(ctx.value >= UPDATE_MIN_GAS, "Insufficient gas");
        require(msg.attestationRoot != 0, "Invalid attestationRoot");
        require(msg.issuedAt > 0, "Invalid issuedAt");

        let currentTime: Int = now();
        require(msg.issuedAt <= currentTime + MAX_FUTURE_SKEW, "IssuedAt too far in future");
        require(msg.issuedAt + self.maxAge >= currentTime, "Oracle update expired");

        if (self.hasRoot) {
            require(msg.epoch > self.epoch, "Epoch must strictly advance");
            require(msg.qreconHeight >= self.qreconHeight, "Height cannot regress");
            require(msg.issuedAt >= self.issuedAt, "IssuedAt cannot regress");
        } else {
            require(msg.epoch > 0, "Epoch must be positive");
        }

        let digest: Int = computeOracleSigningHash(
            self.networkId,
            myAddress(),
            msg.epoch,
            msg.qreconHeight,
            msg.attestationRoot,
            msg.canaryAlertBitmap,
            msg.issuedAt,
        );

        // Iterate strictly over registered indices [0..signerCount-1] so gas is
        // bounded and unknown indices in msg.signatures can never inflate quorum.
        let validCount: Int = 0;
        let i: Int = 0;
        while (i < self.signerCount) {
            let sigCellOpt: Cell? = msg.signatures.get(i);
            if (sigCellOpt != null) {
                let parsedSig: ParsedCellRaw = parseCellExoticSafe(sigCellOpt!!);
                require(
                    !parsedSig.isExotic && parsedSig.slice.bits() == 512 && parsedSig.slice.refs() == 0,
                    "Invalid signature format",
                );
                let pk: Int = self.signers.get(i)!!;
                require(checkSignature(digest, parsedSig.slice, pk), "Invalid signature");
                validCount += 1;
            }
            i += 1;
        }
        require(validCount >= self.threshold, "Insufficient valid signatures");

        self.hasRoot = true;
        self.epoch = msg.epoch;
        self.qreconHeight = msg.qreconHeight;
        self.attestationRoot = msg.attestationRoot;
        self.canaryAlertBitmap = msg.canaryAlertBitmap;
        self.issuedAt = msg.issuedAt;
        self.updatedAt = currentTime;

        emit(OracleRootUpdatedEvent{
            queryId: msg.queryId,
            epoch: msg.epoch,
            qreconHeight: msg.qreconHeight,
            attestationRoot: msg.attestationRoot,
            canaryAlertBitmap: msg.canaryAlertBitmap,
            issuedAt: msg.issuedAt,
            validSignatures: validCount,
        }.toCell());

        // Preserve existing contract balance (at least ORACLE_MIN_STORAGE) and
        // refund unused gas to the submitting relayer. Storage-replenishment
        // exception: if storage rent depleted balance below ORACLE_MIN_STORAGE,
        // `ReserveAtMost` retains up to ORACLE_MIN_STORAGE first (consuming the
        // remaining TON) and `SendIgnoreErrors` lets the state update commit
        // without a refund or acknowledgement comment.
        let keep: Int = max(myBalance() - ctx.value, ORACLE_MIN_STORAGE);
        nativeReserve(keep, ReserveAtMost);
        send(SendParameters{
            to: ctx.sender,
            value: 0,
            mode: SendRemainingBalance | SendIgnoreErrors,
            bounce: false,
            body: "Oracle root updated".asComment(),
        });
    }

    receive(msg: PauseOracle) {
        let ctx: Context = context();
        require(ctx.sender == self.guardian, "Only guardian");
        require(ctx.value >= GUARDIAN_MIN_GAS, "Insufficient gas");
        require(!self.paused, "Already paused");

        self.paused = true;
        emit(OraclePausedEvent{
            queryId: msg.queryId,
            pausedAt: now(),
        }.toCell());

        // Same storage-replenishment priority as UpdateOracleRoot: if balance
        // was depleted below ORACLE_MIN_STORAGE, reserve consumes the remainder
        // and no refund/acknowledgement comment is sent.
        let keep: Int = max(myBalance() - ctx.value, ORACLE_MIN_STORAGE);
        nativeReserve(keep, ReserveAtMost);
        send(SendParameters{
            to: ctx.sender,
            value: 0,
            mode: SendRemainingBalance | SendIgnoreErrors,
            bounce: false,
            body: "Oracle paused".asComment(),
        });
    }

    receive(msg: UnpauseOracle) {
        let ctx: Context = context();
        require(ctx.sender == self.guardian, "Only guardian");
        require(ctx.value >= GUARDIAN_MIN_GAS, "Insufficient gas");
        require(self.paused, "Not paused");

        self.paused = false;
        emit(OracleUnpausedEvent{
            queryId: msg.queryId,
            unpausedAt: now(),
        }.toCell());

        // Same storage-replenishment priority as UpdateOracleRoot/PauseOracle.
        let keep: Int = max(myBalance() - ctx.value, ORACLE_MIN_STORAGE);
        nativeReserve(keep, ReserveAtMost);
        send(SendParameters{
            to: ctx.sender,
            value: 0,
            mode: SendRemainingBalance | SendIgnoreErrors,
            bounce: false,
            body: "Oracle unpaused".asComment(),
        });
    }

    // ─── Read-only getters ───────────────────────────────────────────────────

    get fun get_oracle_info(): OracleInfo {
        return OracleInfo{
            networkId: self.networkId,
            guardian: self.guardian,
            threshold: self.threshold,
            signerCount: self.signerCount,
            maxAge: self.maxAge,
            paused: self.paused,
            hasRoot: self.hasRoot,
            epoch: self.epoch,
            qreconHeight: self.qreconHeight,
            attestationRoot: self.attestationRoot,
            canaryAlertBitmap: self.canaryAlertBitmap,
            issuedAt: self.issuedAt,
            updatedAt: self.updatedAt,
        };
    }

    get fun get_signer(index: Int): Int? {
        if (index < 0 || index >= self.signerCount) {
            return null;
        }
        return self.signers.get(index);
    }

    // Returns true whenever an anchored epoch carries any non-zero Canary Siren
    // bit — intentionally remains true even if updates are paused so a pause
    // circuit breaker can never silence an active Q-Day Siren.
    get fun is_siren_active(): Bool {
        return self.hasRoot && self.canaryAlertBitmap != 0;
    }

    // Fail-closed freshness check: false before first root, while paused, or
    // once `issuedAt + maxAge < now()`.
    get fun is_fresh(): Bool {
        return self.hasRoot && !self.paused && (now() <= self.issuedAt + self.maxAge);
    }

    // Exposes the exact canonical SHA-256 signing digest for relayers and tests.
    get fun get_signing_hash(
        epoch: Int,
        qreconHeight: Int,
        attestationRoot: Int,
        canaryAlertBitmap: Int,
        issuedAt: Int,
    ): Int {
        return computeOracleSigningHash(
            self.networkId,
            myAddress(),
            epoch,
            qreconHeight,
            attestationRoot,
            canaryAlertBitmap,
            issuedAt,
        );
    }

    // Pure helper exposing the exact 0x00 domain-separated exposure leaf hash.
    get fun compute_exposure_leaf(
        addressHash: Int,
        score: Int,
        grade: Int,
        attestationTimestamp: Int,
    ): Int {
        return computeExposureLeafHash(addressHash, score, grade, attestationTimestamp);
    }

    // Verifies a 0x00/0x01 domain-separated SHA-256 Merkle inclusion proof
    // against the currently active `attestationRoot`.
    //
    // `proof` is a singly linked cell chain (or null for a single-leaf tree):
    //   each cell = 1-bit `isRightSibling` || 256-bit `siblingHash` || optional next ref.
    // Returns false (fail-closed) when uninitialized, paused, stale, malformed,
    // over depth limit, self-duplicated (CVE-2012-2459 guard), or mismatched.
    get fun verify_exposure_inclusion(
        addressHash: Int,
        score: Int,
        grade: Int,
        attestationTimestamp: Int,
        proof: Cell?,
    ): Bool {
        if (!self.hasRoot || self.paused || now() > self.issuedAt + self.maxAge) {
            return false;
        }
        if (
            addressHash < 0 ||
            addressHash > MAX_UINT256 ||
            attestationTimestamp < 0 ||
            attestationTimestamp > MAX_UINT64
        ) {
            return false;
        }
        if (!isValidScoreGrade(score, grade)) {
            return false;
        }

        let current: Int = computeExposureLeafHash(addressHash, score, grade, attestationTimestamp);
        let cursor: Cell? = proof;
        let depth: Int = 0;

        while (cursor != null) {
            if (depth >= MAX_MERKLE_DEPTH) {
                return false;
            }
            let parsedStep: ParsedCellRaw = parseCellExoticSafe(cursor!!);
            if (parsedStep.isExotic) {
                return false;
            }
            let step: Slice = parsedStep.slice;
            if (step.bits() != 257 || step.refs() > 1) {
                return false;
            }
            let isRightSibling: Bool = step.loadBool();
            let sibling: Int = step.loadUint(256);

            // Defense-in-depth against odd-node self-duplication proofs.
            if (sibling == current) {
                return false;
            }

            if (isRightSibling) {
                current = computeMerkleNodeHash(current, sibling);
            } else {
                current = computeMerkleNodeHash(sibling, current);
            }

            if (step.refs() == 1) {
                cursor = step.loadRef();
            } else {
                cursor = null;
            }
            depth += 1;
        }

        return current == self.attestationRoot;
    }
}
