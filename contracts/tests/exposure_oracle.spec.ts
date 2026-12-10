/**
 * QRECON Cross-Chain Exposure Oracle (Tier 2 #8, ADR-016) sandbox tests.
 * Exercises the compiled Tact contract in @ton/sandbox against real Ed25519
 * signatures, domain-separated SHA-256 digests, replay/staleness guards,
 * Canary Siren state, 0x00/0x01 Merkle inclusion proofs, and guardian pause.
 */
import { createHash } from 'node:crypto';
import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Address, beginCell, BitBuilder, Cell, Dictionary, toNano } from '@ton/core';
import { KeyPair, keyPairFromSeed, sign } from '@ton/crypto';
import '@ton/test-utils';
import { findTransaction } from '@ton/test-utils';
import {
    ExposureOracle,
    ExposureOracle_errors_backward as OE,
} from '../build/ExposureOracle_ExposureOracle';

const DOMAIN_ORACLE = Buffer.from('qrecon:v2:oracle:ton', 'utf8');
const DOMAIN_LEAF = Buffer.from('qrecon:v2:leaf', 'utf8');

const GRADE_A = 65n; // 'A' (0..19)
const GRADE_B = 66n; // 'B' (20..39)
const GRADE_C = 67n; // 'C' (40..59)
const GRADE_D = 68n; // 'D' (60..79)
const GRADE_F = 70n; // 'F' (80..100)
const GRADE_U = 85n; // 'U' (inconclusive)

const BASE_TIME = 1_796_900_000;
const MAX_AGE = 3600n;
const TON_TESTNET_ID = -3n;
const TON_MAINNET_ID = -239n;

function sha256Buf(buf: Buffer): Buffer {
    return createHash('sha256').update(buf).digest();
}

function bufToBigInt(buf: Buffer): bigint {
    return BigInt('0x' + buf.toString('hex'));
}

function bigIntToBuf32(n: bigint): Buffer {
    return Buffer.from(n.toString(16).padStart(64, '0'), 'hex');
}

function deterministicKeyPair(label: string): KeyPair {
    return keyPairFromSeed(sha256Buf(Buffer.from(`qrecon-oracle-test-key:${label}`, 'utf8')));
}

function pubkeyToBigInt(kp: KeyPair): bigint {
    return bufToBigInt(kp.publicKey);
}

/** Independent off-chain canonical signing digest matching ExposureOracle. */
function offchainOracleDigest(
    networkId: bigint,
    oracleAddress: Address,
    epoch: bigint,
    qreconHeight: bigint,
    attestationRoot: bigint,
    canaryAlertBitmap: bigint,
    issuedAt: bigint,
    domain: Buffer = DOMAIN_ORACLE,
): Buffer {
    const buf = Buffer.alloc(domain.length + 4 + 1 + 32 + 8 + 8 + 32 + 8 + 8);
    let offset = 0;
    domain.copy(buf, offset);
    offset += domain.length;
    buf.writeInt32BE(Number(networkId), offset);
    offset += 4;
    buf.writeInt8(oracleAddress.workChain, offset);
    offset += 1;
    oracleAddress.hash.copy(buf, offset);
    offset += 32;
    buf.writeBigUInt64BE(epoch, offset);
    offset += 8;
    buf.writeBigUInt64BE(qreconHeight, offset);
    offset += 8;
    bigIntToBuf32(attestationRoot).copy(buf, offset);
    offset += 32;
    buf.writeBigUInt64BE(canaryAlertBitmap, offset);
    offset += 8;
    buf.writeBigUInt64BE(issuedAt, offset);
    return sha256Buf(buf);
}

/** Independent off-chain 0x00 domain-separated SHA-256 exposure leaf hash. */
function offchainLeafHash(
    addressHash: bigint,
    score: bigint,
    grade: bigint,
    attestationTimestamp: bigint,
): bigint {
    const buf = Buffer.alloc(1 + DOMAIN_LEAF.length + 32 + 1 + 1 + 8);
    let offset = 0;
    buf.writeUInt8(0x00, offset);
    offset += 1;
    DOMAIN_LEAF.copy(buf, offset);
    offset += DOMAIN_LEAF.length;
    bigIntToBuf32(addressHash).copy(buf, offset);
    offset += 32;
    buf.writeUInt8(Number(score), offset);
    offset += 1;
    buf.writeUInt8(Number(grade), offset);
    offset += 1;
    buf.writeBigUInt64BE(attestationTimestamp, offset);
    return bufToBigInt(sha256Buf(buf));
}

/** Independent off-chain 0x01 domain-separated SHA-256 internal node hash. */
function offchainNodeHash(left: bigint, right: bigint): bigint {
    const buf = Buffer.alloc(1 + 32 + 32);
    buf.writeUInt8(0x01, 0);
    bigIntToBuf32(left).copy(buf, 1);
    bigIntToBuf32(right).copy(buf, 33);
    return bufToBigInt(sha256Buf(buf));
}

type ProofStep = { isRightSibling: boolean; sibling: bigint };

/**
 * Builds a domain-separated 0x00/0x01 Merkle tree promoting odd nodes WITHOUT
 * duplication (mitigating CVE-2012-2459) and returns root + per-leaf proofs.
 */
function buildMerkleTreeV2(leafHashes: bigint[]): { root: bigint; proofs: ProofStep[][] } {
    if (leafHashes.length === 0) {
        throw new Error('at least one leaf required');
    }
    const proofs: ProofStep[][] = leafHashes.map(() => []);
    let layer = leafHashes.map((hash, i) => ({ hash, indices: [i] }));

    while (layer.length > 1) {
        const next: { hash: bigint; indices: number[] }[] = [];
        for (let i = 0; i < layer.length; i += 2) {
            if (i + 1 < layer.length) {
                const left = layer[i];
                const right = layer[i + 1];
                for (const idx of left.indices) {
                    proofs[idx].push({ isRightSibling: true, sibling: right.hash });
                }
                for (const idx of right.indices) {
                    proofs[idx].push({ isRightSibling: false, sibling: left.hash });
                }
                next.push({
                    hash: offchainNodeHash(left.hash, right.hash),
                    indices: [...left.indices, ...right.indices],
                });
            } else {
                // Promote odd node directly without self-duplication.
                next.push(layer[i]);
            }
        }
        layer = next;
    }
    return { root: layer[0].hash, proofs };
}

/** Encodes proof steps into the linked TVM Cell chain expected by the getter. */
function encodeProofCell(steps: ProofStep[]): Cell | null {
    let acc: Cell | null = null;
    for (let i = steps.length - 1; i >= 0; i--) {
        const b = beginCell().storeBit(steps[i].isRightSibling).storeUint(steps[i].sibling, 256);
        if (acc !== null) b.storeRef(acc);
        acc = b.endCell();
    }
    return acc;
}

function buildSignerDict(keys: KeyPair[]): Dictionary<number, bigint> {
    const dict = Dictionary.empty(Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256));
    keys.forEach((kp, idx) => dict.set(idx, pubkeyToBigInt(kp)));
    return dict;
}

function buildSignatureDict(
    digest: Buffer,
    signers: { index: number; keyPair: KeyPair }[],
): Dictionary<number, Cell> {
    const dict = Dictionary.empty(Dictionary.Keys.Uint(8), Dictionary.Values.Cell());
    for (const { index, keyPair } of signers) {
        const sig = sign(digest, keyPair.secretKey);
        dict.set(index, beginCell().storeBuffer(sig).endCell());
    }
    return dict;
}

function addrHash(label: string): bigint {
    return bufToBigInt(sha256Buf(Buffer.from(label, 'utf8')));
}

describe('ExposureOracle (QRECON Tier 2 #8)', () => {
    let blockchain: Blockchain;
    let guardian: SandboxContract<TreasuryContract>;
    let relayer: SandboxContract<TreasuryContract>;
    let stranger: SandboxContract<TreasuryContract>;
    let validatorKeys: KeyPair[];
    let rogueKey: KeyPair;
    let oracle: SandboxContract<ExposureOracle>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        blockchain.now = BASE_TIME;
        guardian = await blockchain.treasury('guardian');
        relayer = await blockchain.treasury('relayer');
        stranger = await blockchain.treasury('stranger');

        validatorKeys = [
            deterministicKeyPair('val-0'),
            deterministicKeyPair('val-1'),
            deterministicKeyPair('val-2'),
        ];
        rogueKey = deterministicKeyPair('rogue');

        oracle = blockchain.openContract(
            await ExposureOracle.fromInit(
                TON_TESTNET_ID,
                guardian.address,
                2n,
                3n,
                MAX_AGE,
                buildSignerDict(validatorKeys),
            ),
        );
        const deploy = await oracle.send(guardian.getSender(), { value: toNano('0.2') }, null);
        expect(deploy.transactions).toHaveTransaction({
            to: oracle.address,
            deploy: true,
            success: true,
        });
    });

    async function submitRoot(
        opts: {
            epoch?: bigint;
            qreconHeight?: bigint;
            attestationRoot?: bigint;
            canaryAlertBitmap?: bigint;
            issuedAt?: bigint;
            signerIndices?: number[];
            signatures?: Dictionary<number, Cell>;
            sender?: SandboxContract<TreasuryContract>;
            value?: bigint;
            targetOracle?: SandboxContract<ExposureOracle>;
        } = {},
    ) {
        const target = opts.targetOracle ?? oracle;
        const epoch = opts.epoch ?? 1n;
        const qreconHeight = opts.qreconHeight ?? 11_800n;
        const attestationRoot = opts.attestationRoot ?? addrHash('root-1');
        const canaryAlertBitmap = opts.canaryAlertBitmap ?? 0n;
        const issuedAt = opts.issuedAt ?? BigInt(blockchain.now ?? BASE_TIME);
        const digest = offchainOracleDigest(
            TON_TESTNET_ID,
            target.address,
            epoch,
            qreconHeight,
            attestationRoot,
            canaryAlertBitmap,
            issuedAt,
        );
        const indices = opts.signerIndices ?? [0, 1];
        const signatures =
            opts.signatures ??
            buildSignatureDict(
                digest,
                indices.map((index) => ({ index, keyPair: validatorKeys[index] })),
            );

        return target.send(
            (opts.sender ?? relayer).getSender(),
            { value: opts.value ?? toNano('0.1') },
            {
                $$type: 'UpdateOracleRoot',
                queryId: 1n,
                epoch,
                qreconHeight,
                attestationRoot,
                canaryAlertBitmap,
                issuedAt,
                signatures,
            },
        );
    }

    describe('deployment and initialization invariants', () => {
        it('initializes getters safely before any root is anchored', async () => {
            const info = await oracle.getGetOracleInfo();
            expect(info.networkId).toBe(TON_TESTNET_ID);
            expect(info.guardian.equals(guardian.address)).toBe(true);
            expect(info.threshold).toBe(2n);
            expect(info.signerCount).toBe(3n);
            expect(info.maxAge).toBe(MAX_AGE);
            expect(info.paused).toBe(false);
            expect(info.hasRoot).toBe(false);
            expect(info.epoch).toBe(0n);
            expect(info.qreconHeight).toBe(0n);
            expect(info.attestationRoot).toBe(0n);
            expect(info.canaryAlertBitmap).toBe(0n);

            expect(await oracle.getIsFresh()).toBe(false);
            expect(await oracle.getIsSirenActive()).toBe(false);
            expect(await oracle.getGetSigner(0n)).toBe(pubkeyToBigInt(validatorKeys[0]));
            expect(await oracle.getGetSigner(1n)).toBe(pubkeyToBigInt(validatorKeys[1]));
            expect(await oracle.getGetSigner(2n)).toBe(pubkeyToBigInt(validatorKeys[2]));
            expect(await oracle.getGetSigner(3n)).toBeNull();
            expect(await oracle.getGetSigner(-1n)).toBeNull();
        });

        it('rejects invalid/out-of-range networkId, zero guardian, threshold < 2, count < threshold, count > 10, and invalid maxAge', async () => {
            const badConfigs: Array<[bigint, Address, bigint, bigint, bigint, Dictionary<number, bigint>, number]> = [
                [0n, guardian.address, 2n, 3n, MAX_AGE, buildSignerDict(validatorKeys), OE['Invalid networkId']],
                [2_147_483_648n, guardian.address, 2n, 3n, MAX_AGE, buildSignerDict(validatorKeys), OE['Invalid networkId']],
                [-2_147_483_649n, guardian.address, 2n, 3n, MAX_AGE, buildSignerDict(validatorKeys), OE['Invalid networkId']],
                [TON_TESTNET_ID, new Address(0, Buffer.alloc(32)), 2n, 3n, MAX_AGE, buildSignerDict(validatorKeys), OE['Invalid guardian']],
                [TON_TESTNET_ID, guardian.address, 1n, 3n, MAX_AGE, buildSignerDict(validatorKeys), OE['Threshold must be at least 2']],
                [TON_TESTNET_ID, guardian.address, 3n, 2n, MAX_AGE, buildSignerDict(validatorKeys.slice(0, 2)), OE['Signer count below threshold']],
                [TON_TESTNET_ID, guardian.address, 2n, 11n, MAX_AGE, buildSignerDict(validatorKeys), OE['Too many signers']],
                [TON_TESTNET_ID, guardian.address, 2n, 3n, 59n, buildSignerDict(validatorKeys), OE['Invalid maxAge']],
                [TON_TESTNET_ID, guardian.address, 2n, 3n, 86_401n, buildSignerDict(validatorKeys), OE['Invalid maxAge']],
            ];

            for (const [networkId, guardAddr, threshold, count, maxAge, signers, expectedExit] of badConfigs) {
                const bad = blockchain.openContract(
                    await ExposureOracle.fromInit(networkId, guardAddr, threshold, count, maxAge, signers),
                );
                const res = await bad.send(guardian.getSender(), { value: toNano('0.2') }, null);
                expect(res.transactions).toHaveTransaction({
                    to: bad.address,
                    success: false,
                    exitCode: expectedExit,
                });
            }
        });

        it('rejects missing, zero, and duplicate signer public keys at deploy', async () => {
            const missingDict = Dictionary.empty(Dictionary.Keys.Uint(8), Dictionary.Values.BigUint(256));
            missingDict.set(0, pubkeyToBigInt(validatorKeys[0]));
            missingDict.set(2, pubkeyToBigInt(validatorKeys[2]));
            const missing = blockchain.openContract(
                await ExposureOracle.fromInit(TON_TESTNET_ID, guardian.address, 2n, 3n, MAX_AGE, missingDict),
            );
            const r1 = await missing.send(guardian.getSender(), { value: toNano('0.2') }, null);
            expect(r1.transactions).toHaveTransaction({
                to: missing.address,
                success: false,
                exitCode: OE['Missing signer key'],
            });

            const zeroDict = buildSignerDict(validatorKeys);
            zeroDict.set(1, 0n);
            const zero = blockchain.openContract(
                await ExposureOracle.fromInit(TON_TESTNET_ID, guardian.address, 2n, 3n, MAX_AGE, zeroDict),
            );
            const r2 = await zero.send(guardian.getSender(), { value: toNano('0.2') }, null);
            expect(r2.transactions).toHaveTransaction({
                to: zero.address,
                success: false,
                exitCode: OE['Zero signer key'],
            });

            const dupDict = buildSignerDict([validatorKeys[0], validatorKeys[0], validatorKeys[2]]);
            const dup = blockchain.openContract(
                await ExposureOracle.fromInit(TON_TESTNET_ID, guardian.address, 2n, 3n, MAX_AGE, dupDict),
            );
            const r3 = await dup.send(guardian.getSender(), { value: toNano('0.2') }, null);
            expect(r3.transactions).toHaveTransaction({
                to: dup.address,
                success: false,
                exitCode: OE['Duplicate signer key'],
            });
        });
    });

    describe('quorum signature verification and domain separation', () => {
        it('matches off-chain canonical SHA-256 digest bit-for-bit', async () => {
            const root = addrHash('epoch-1-root');
            const onchain = await oracle.getGetSigningHash(1n, 11_800n, root, 0n, BigInt(BASE_TIME));
            const offchain = bufToBigInt(
                offchainOracleDigest(TON_TESTNET_ID, oracle.address, 1n, 11_800n, root, 0n, BigInt(BASE_TIME)),
            );
            expect(onchain).toBe(offchain);
        });

        it('accepts a valid 2-of-3 Ed25519 quorum update, emits event, and returns unused gas', async () => {
            const root = addrHash('epoch-1-root');
            const balanceBefore = (await blockchain.getContract(oracle.address)).balance;

            const res = await submitRoot({
                epoch: 1n,
                qreconHeight: 11_800n,
                attestationRoot: root,
                canaryAlertBitmap: 0n,
                signerIndices: [0, 2],
                sender: stranger,
            });
            expect(res.transactions).toHaveTransaction({
                from: stranger.address,
                to: oracle.address,
                success: true,
            });
            // Unused gas refunded back to the permissionless submitter.
            expect(res.transactions).toHaveTransaction({
                from: oracle.address,
                to: stranger.address,
                success: true,
            });
            // External-out OracleRootUpdatedEvent (0x514f0101) emitted.
            const updateTx = findTransaction(res.transactions, {
                from: stranger.address,
                to: oracle.address,
                success: true,
            });
            expect(updateTx).toBeDefined();
            const extOut = updateTx!.outMessages.values().find((m) => m.info.type === 'external-out');
            expect(extOut).toBeDefined();
            const evSlice = extOut!.body.beginParse();
            expect(evSlice.loadUint(32)).toBe(0x514f0101);
            expect(evSlice.loadUintBig(64)).toBe(1n); // queryId
            expect(evSlice.loadUintBig(64)).toBe(1n); // epoch
            expect(evSlice.loadUintBig(64)).toBe(11_800n); // qreconHeight
            expect(evSlice.loadUintBig(256)).toBe(root); // attestationRoot
            expect(evSlice.loadUintBig(64)).toBe(0n); // canaryAlertBitmap
            expect(evSlice.loadUintBig(64)).toBe(BigInt(BASE_TIME)); // issuedAt
            expect(evSlice.loadUint(8)).toBe(2); // validSignatures

            const info = await oracle.getGetOracleInfo();
            expect(info.hasRoot).toBe(true);
            expect(info.epoch).toBe(1n);
            expect(info.qreconHeight).toBe(11_800n);
            expect(info.attestationRoot).toBe(root);
            expect(info.canaryAlertBitmap).toBe(0n);
            expect(info.issuedAt).toBe(BigInt(BASE_TIME));
            expect(info.updatedAt).toBe(BigInt(BASE_TIME));
            expect(await oracle.getIsFresh()).toBe(true);
            expect(await oracle.getIsSirenActive()).toBe(false);

            // Contract balance preserved (no relayer drain).
            const balanceAfter = (await blockchain.getContract(oracle.address)).balance;
            expect(balanceAfter).toBeGreaterThanOrEqual(toNano('0.05'));
            expect(balanceBefore - balanceAfter).toBeLessThan(toNano('0.01'));
        });

        it('accepts a full 3-of-3 quorum update', async () => {
            const res = await submitRoot({ epoch: 1n, signerIndices: [0, 1, 2] });
            expect(res.transactions).toHaveTransaction({ to: oracle.address, success: true });
            expect((await oracle.getGetOracleInfo()).epoch).toBe(1n);
        });

        it('supports maximum 10-of-10 quorum within UPDATE_MIN_GAS budget', async () => {
            const tenKeys = Array.from({ length: 10 }, (_, i) => deterministicKeyPair(`max-val-${i}`));
            const maxOracle = blockchain.openContract(
                await ExposureOracle.fromInit(
                    TON_TESTNET_ID,
                    guardian.address,
                    10n,
                    10n,
                    MAX_AGE,
                    buildSignerDict(tenKeys),
                ),
            );
            const deploy = await maxOracle.send(guardian.getSender(), { value: toNano('0.2') }, null);
            expect(deploy.transactions).toHaveTransaction({ to: maxOracle.address, deploy: true, success: true });

            const root = addrHash('ten-of-ten');
            const issuedAt = BigInt(BASE_TIME);
            const digest = offchainOracleDigest(TON_TESTNET_ID, maxOracle.address, 1n, 12_000n, root, 0n, issuedAt);
            const sigs = buildSignatureDict(
                digest,
                tenKeys.map((keyPair, index) => ({ index, keyPair })),
            );
            // Send exact UPDATE_MIN_GAS (0.05 TON) to prove 10 CHKSIGNU calls fit cleanly.
            const res = await maxOracle.send(
                relayer.getSender(),
                { value: toNano('0.05') },
                {
                    $$type: 'UpdateOracleRoot',
                    queryId: 77n,
                    epoch: 1n,
                    qreconHeight: 12_000n,
                    attestationRoot: root,
                    canaryAlertBitmap: 0n,
                    issuedAt,
                    signatures: sigs,
                },
            );
            expect(res.transactions).toHaveTransaction({ to: maxOracle.address, success: true });
            expect((await maxOracle.getGetOracleInfo()).epoch).toBe(1n);
        });

        it('bounces single-signer update below threshold', async () => {
            const res = await submitRoot({ epoch: 1n, signerIndices: [0] });
            expect(res.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Insufficient valid signatures'],
            });
            expect((await oracle.getGetOracleInfo()).hasRoot).toBe(false);
        });

        it('bounces when an unregistered extra index is added to pad 1 valid signature', async () => {
            const digest = offchainOracleDigest(TON_TESTNET_ID, oracle.address, 1n, 11_800n, addrHash('r'), 0n, BigInt(BASE_TIME));
            const sigs = buildSignatureDict(digest, [
                { index: 0, keyPair: validatorKeys[0] },
                { index: 3, keyPair: rogueKey },
                { index: 99, keyPair: validatorKeys[1] },
            ]);
            const res = await submitRoot({ epoch: 1n, attestationRoot: addrHash('r'), signatures: sigs });
            expect(res.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Insufficient valid signatures'],
            });
        });

        it('bounces forged, corrupted, wrong-key, malformed, and wrong-domain signatures', async () => {
            const root = addrHash('forged-test');
            const digest = offchainOracleDigest(TON_TESTNET_ID, oracle.address, 1n, 11_800n, root, 0n, BigInt(BASE_TIME));

            // 1. Rogue key signing under signer index 1
            const rogueSigs = buildSignatureDict(digest, [
                { index: 0, keyPair: validatorKeys[0] },
                { index: 1, keyPair: rogueKey },
            ]);
            const r1 = await submitRoot({ epoch: 1n, attestationRoot: root, signatures: rogueSigs });
            expect(r1.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid signature'],
            });

            // 2. 1-bit flipped in a valid signature
            const rawSig = Buffer.from(sign(digest, validatorKeys[1].secretKey));
            rawSig[0] ^= 0x01;
            const flippedSigs = buildSignatureDict(digest, [{ index: 0, keyPair: validatorKeys[0] }]);
            flippedSigs.set(1, beginCell().storeBuffer(rawSig).endCell());
            const r2 = await submitRoot({ epoch: 1n, attestationRoot: root, signatures: flippedSigs });
            expect(r2.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid signature'],
            });

            // 3. Wrong domain prefix ("qrecon:v2:oracle:evm")
            const wrongDomainDigest = offchainOracleDigest(
                TON_TESTNET_ID,
                oracle.address,
                1n,
                11_800n,
                root,
                0n,
                BigInt(BASE_TIME),
                Buffer.from('qrecon:v2:oracle:evm', 'utf8'),
            );
            const wrongDomainSigs = buildSignatureDict(wrongDomainDigest, [
                { index: 0, keyPair: validatorKeys[0] },
                { index: 1, keyPair: validatorKeys[1] },
            ]);
            const r3 = await submitRoot({ epoch: 1n, attestationRoot: root, signatures: wrongDomainSigs });
            expect(r3.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid signature'],
            });

            // 4. Malformed signature length (63 bytes instead of 64)
            const shortSigs = buildSignatureDict(digest, [{ index: 0, keyPair: validatorKeys[0] }]);
            shortSigs.set(1, beginCell().storeBuffer(Buffer.alloc(63, 7)).endCell());
            const r4 = await submitRoot({ epoch: 1n, attestationRoot: root, signatures: shortSigs });
            expect(r4.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid signature format'],
            });

            // 5. Malformed signature cell carrying an unexpected child ref (512 bits + 1 ref)
            const sigWithRef = buildSignatureDict(digest, [{ index: 0, keyPair: validatorKeys[0] }]);
            sigWithRef.set(
                1,
                beginCell()
                    .storeBuffer(sign(digest, validatorKeys[1].secretKey))
                    .storeRef(beginCell().storeUint(1, 8).endCell())
                    .endCell(),
            );
            const r5 = await submitRoot({ epoch: 1n, attestationRoot: root, signatures: sigWithRef });
            expect(r5.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid signature format'],
            });

            // 6. Exotic Library cell in signatures map rejects cleanly with Invalid signature format (not TVM exit 9)
            const exoticBits = new BitBuilder(8 + 256);
            exoticBits.writeUint(2, 8); // TVM Library exotic cell type = 2
            exoticBits.writeBuffer(Buffer.alloc(32, 0xab));
            const exoticSigCell = new Cell({ exotic: true, bits: exoticBits.build() });
            const exoticSigs = buildSignatureDict(digest, [{ index: 0, keyPair: validatorKeys[0] }]);
            exoticSigs.set(1, exoticSigCell);
            const r6 = await submitRoot({ epoch: 1n, attestationRoot: root, signatures: exoticSigs });
            expect(r6.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid signature format'],
            });
        });

        it('rejects cross-network (testnet -> mainnet) and cross-instance signature replay', async () => {
            // 1. Same guardian, threshold, maxAge, and validator keys, but TON mainnet networkId (-239).
            // Distinct networkId changes BOTH the derived contract address AND the signed digest.
            const mainnetOracle = blockchain.openContract(
                await ExposureOracle.fromInit(
                    TON_MAINNET_ID,
                    guardian.address,
                    2n,
                    3n,
                    MAX_AGE,
                    buildSignerDict(validatorKeys),
                ),
            );
            await mainnetOracle.send(guardian.getSender(), { value: toNano('0.2') }, null);
            expect(mainnetOracle.address.equals(oracle.address)).toBe(false);

            const root = addrHash('cross-network');
            const testnetDigest = offchainOracleDigest(
                TON_TESTNET_ID,
                oracle.address,
                1n,
                11_800n,
                root,
                0n,
                BigInt(BASE_TIME),
            );
            const testnetSigs = buildSignatureDict(testnetDigest, [
                { index: 0, keyPair: validatorKeys[0] },
                { index: 1, keyPair: validatorKeys[1] },
            ]);
            const crossNetworkReplay = await submitRoot({
                targetOracle: mainnetOracle,
                epoch: 1n,
                attestationRoot: root,
                signatures: testnetSigs,
            });
            expect(crossNetworkReplay.transactions).toHaveTransaction({
                to: mainnetOracle.address,
                success: false,
                exitCode: OE['Invalid signature'],
            });

            // 2. Even if someone signed mainnetOracle's address with the wrong networkId (-3), it fails.
            const wrongNetIdDigest = offchainOracleDigest(
                TON_TESTNET_ID,
                mainnetOracle.address,
                1n,
                11_800n,
                root,
                0n,
                BigInt(BASE_TIME),
            );
            const wrongNetIdSigs = buildSignatureDict(wrongNetIdDigest, [
                { index: 0, keyPair: validatorKeys[0] },
                { index: 1, keyPair: validatorKeys[1] },
            ]);
            const wrongNetReplay = await submitRoot({
                targetOracle: mainnetOracle,
                epoch: 1n,
                attestationRoot: root,
                signatures: wrongNetIdSigs,
            });
            expect(wrongNetReplay.transactions).toHaveTransaction({
                to: mainnetOracle.address,
                success: false,
                exitCode: OE['Invalid signature'],
            });

            // 3. Cross-instance replay on the same network (different guardian -> different address).
            const oracleB = blockchain.openContract(
                await ExposureOracle.fromInit(
                    TON_TESTNET_ID,
                    relayer.address,
                    2n,
                    3n,
                    MAX_AGE,
                    buildSignerDict(validatorKeys),
                ),
            );
            await oracleB.send(relayer.getSender(), { value: toNano('0.2') }, null);
            expect(oracleB.address.equals(oracle.address)).toBe(false);

            const replay = await submitRoot({
                targetOracle: oracleB,
                epoch: 1n,
                attestationRoot: root,
                signatures: testnetSigs,
            });
            expect(replay.transactions).toHaveTransaction({
                to: oracleB.address,
                success: false,
                exitCode: OE['Invalid signature'],
            });
        });

        it('bounces under-funded updates below UPDATE_MIN_GAS and zero attestationRoot / issuedAt', async () => {
            const res = await submitRoot({ epoch: 1n, value: toNano('0.01') });
            expect(res.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Insufficient gas'],
            });

            const zeroRoot = await submitRoot({ epoch: 1n, attestationRoot: 0n });
            expect(zeroRoot.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid attestationRoot'],
            });

            const zeroTs = await submitRoot({ epoch: 1n, issuedAt: 0n });
            expect(zeroTs.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Invalid issuedAt'],
            });
        });

        it('commits urgent 10-of-10 Siren update and guardian pause even when storage rent depleted balance below ORACLE_MIN_STORAGE', async () => {
            const tenKeys = Array.from({ length: 10 }, (_, i) => deterministicKeyPair(`depleted-val-${i}`));
            const depletedOracle = blockchain.openContract(
                await ExposureOracle.fromInit(
                    TON_TESTNET_ID,
                    guardian.address,
                    10n,
                    10n,
                    MAX_AGE,
                    buildSignerDict(tenKeys),
                ),
            );
            // Deploy with tight balance, then advance clock by 10 years so TVM storage rent
            // drains the contract well below ORACLE_MIN_STORAGE (0.05 TON).
            const dep = await depletedOracle.send(guardian.getSender(), { value: toNano('0.06') }, null);
            expect(dep.transactions).toHaveTransaction({ to: depletedOracle.address, deploy: true, success: true });

            blockchain.now = BASE_TIME + 10 * 365 * 86_400;
            // Send a tiny 0.001 TON top-up to force TVM to collect accumulated storage rent.
            await depletedOracle.send(stranger.getSender(), { value: toNano('0.001') }, null);
            const balanceAfterRent = (await blockchain.getContract(depletedOracle.address)).balance;
            expect(balanceAfterRent).toBeLessThan(toNano('0.05'));

            const root = addrHash('urgent-siren-depleted');
            const issuedAt = BigInt(blockchain.now);
            const digest = offchainOracleDigest(
                TON_TESTNET_ID,
                depletedOracle.address,
                1n,
                99_000n,
                root,
                1n,
                issuedAt,
            );
            const sigs = buildSignatureDict(
                digest,
                tenKeys.map((keyPair, index) => ({ index, keyPair })),
            );

            // Urgent 10-of-10 Siren update at exact UPDATE_MIN_GAS (0.05 TON) MUST still commit.
            const sirenRes = await depletedOracle.send(
                relayer.getSender(),
                { value: toNano('0.05') },
                {
                    $$type: 'UpdateOracleRoot',
                    queryId: 88n,
                    epoch: 1n,
                    qreconHeight: 99_000n,
                    attestationRoot: root,
                    canaryAlertBitmap: 1n,
                    issuedAt,
                    signatures: sigs,
                },
            );
            expect(sirenRes.transactions).toHaveTransaction({
                from: relayer.address,
                to: depletedOracle.address,
                success: true,
            });
            expect(await depletedOracle.getIsSirenActive()).toBe(true);
            expect((await depletedOracle.getGetOracleInfo()).epoch).toBe(1n);

            // Guardian pause at exact GUARDIAN_MIN_GAS (0.02 TON) MUST also commit from depleted balance.
            const pauseRes = await depletedOracle.send(
                guardian.getSender(),
                { value: toNano('0.02') },
                { $$type: 'PauseOracle', queryId: 89n },
            );
            expect(pauseRes.transactions).toHaveTransaction({
                from: guardian.address,
                to: depletedOracle.address,
                success: true,
            });
            expect(await depletedOracle.getIsFresh()).toBe(false);
            expect(await depletedOracle.getIsSirenActive()).toBe(true);
        });
    });

    describe('monotonicity, replay protection, and staleness TTL', () => {
        it('rejects epoch 0 on initial update, and rejects duplicate or regressed epochs', async () => {
            const r0 = await submitRoot({ epoch: 0n });
            expect(r0.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Epoch must be positive'],
            });

            const r1 = await submitRoot({ epoch: 5n, qreconHeight: 12_000n });
            expect(r1.transactions).toHaveTransaction({ to: oracle.address, success: true });

            const sameEpoch = await submitRoot({ epoch: 5n, qreconHeight: 12_100n });
            expect(sameEpoch.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Epoch must strictly advance'],
            });

            const olderEpoch = await submitRoot({ epoch: 4n, qreconHeight: 12_100n });
            expect(olderEpoch.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Epoch must strictly advance'],
            });

            const lowerHeight = await submitRoot({ epoch: 6n, qreconHeight: 11_999n });
            expect(lowerHeight.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Height cannot regress'],
            });

            // Same-height emergency epoch bump (e.g., mid-epoch SIREN_TRIGGER) is allowed.
            const sameHeightEmergency = await submitRoot({
                epoch: 6n,
                qreconHeight: 12_000n,
                canaryAlertBitmap: 1n,
            });
            expect(sameHeightEmergency.transactions).toHaveTransaction({
                to: oracle.address,
                success: true,
            });
            expect(await oracle.getIsSirenActive()).toBe(true);
        });

        it('rejects expired updates, future-skewed issuedAt, and regressed issuedAt', async () => {
            const expired = await submitRoot({
                epoch: 1n,
                issuedAt: BigInt(BASE_TIME) - MAX_AGE - 1n,
            });
            expect(expired.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Oracle update expired'],
            });

            const farFuture = await submitRoot({
                epoch: 1n,
                issuedAt: BigInt(BASE_TIME) + 301n,
            });
            expect(farFuture.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['IssuedAt too far in future'],
            });

            // Exact boundary (+300s skew) succeeds, then older issuedAt on next epoch bounces.
            const ok = await submitRoot({ epoch: 1n, issuedAt: BigInt(BASE_TIME) + 100n });
            expect(ok.transactions).toHaveTransaction({ to: oracle.address, success: true });

            const regressedTime = await submitRoot({ epoch: 2n, issuedAt: BigInt(BASE_TIME) + 99n });
            expect(regressedTime.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['IssuedAt cannot regress'],
            });
        });

        it('flips is_fresh() and verify_exposure_inclusion() to false once maxAge expires', async () => {
            const leafHash = offchainLeafHash(addrHash('btc:1A1z'), 48n, GRADE_C, BigInt(BASE_TIME));
            await submitRoot({ epoch: 1n, attestationRoot: leafHash, issuedAt: BigInt(BASE_TIME) });

            expect(await oracle.getIsFresh()).toBe(true);
            expect(
                await oracle.getVerifyExposureInclusion(
                    addrHash('btc:1A1z'),
                    48n,
                    GRADE_C,
                    BigInt(BASE_TIME),
                    null,
                ),
            ).toBe(true);

            // Exactly at expiry boundary: still fresh.
            blockchain.now = BASE_TIME + Number(MAX_AGE);
            expect(await oracle.getIsFresh()).toBe(true);

            // 1 second past expiry: stale and fail-closed.
            blockchain.now = BASE_TIME + Number(MAX_AGE) + 1;
            expect(await oracle.getIsFresh()).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(
                    addrHash('btc:1A1z'),
                    48n,
                    GRADE_C,
                    BigInt(BASE_TIME),
                    null,
                ),
            ).toBe(false);
        });
    });

    describe('Canary Siren alerts and guardian circuit breaker', () => {
        it('flips is_siren_active() immediately on non-zero canaryAlertBitmap and keeps it active across pause', async () => {
            await submitRoot({ epoch: 1n, canaryAlertBitmap: 0n });
            expect(await oracle.getIsSirenActive()).toBe(false);

            // BTC (bit 0) + ETH (bit 1) canaries triggered -> bitmap 0b11 = 3.
            await submitRoot({ epoch: 2n, qreconHeight: 11_801n, canaryAlertBitmap: 3n });
            expect(await oracle.getIsSirenActive()).toBe(true);

            // Guardian pauses oracle: freshness fails closed, but Siren stays RED.
            const pause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'PauseOracle', queryId: 10n },
            );
            expect(pause.transactions).toHaveTransaction({ to: oracle.address, success: true });
            expect(await oracle.getIsFresh()).toBe(false);
            expect(await oracle.getIsSirenActive()).toBe(true);

            // Unpause and clear bitmap on a subsequent quorum-signed epoch.
            const unpause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'UnpauseOracle', queryId: 11n },
            );
            expect(unpause.transactions).toHaveTransaction({ to: oracle.address, success: true });

            await submitRoot({ epoch: 3n, qreconHeight: 11_850n, canaryAlertBitmap: 0n });
            expect(await oracle.getIsSirenActive()).toBe(false);
        });

        it('enforces guardian-only pause/unpause and halts updates while paused', async () => {
            const badPause = await oracle.send(
                stranger.getSender(),
                { value: toNano('0.05') },
                { $$type: 'PauseOracle', queryId: 1n },
            );
            expect(badPause.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Only guardian'],
            });

            const unpauseEarly = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'UnpauseOracle', queryId: 2n },
            );
            expect(unpauseEarly.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Not paused'],
            });

            const pause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'PauseOracle', queryId: 3n },
            );
            expect(pause.transactions).toHaveTransaction({ to: oracle.address, success: true });
            const pauseTx = findTransaction(pause.transactions, { to: oracle.address, success: true });
            const pauseExt = pauseTx!.outMessages.values().find((m) => m.info.type === 'external-out');
            expect(pauseExt).toBeDefined();
            const pauseSlice = pauseExt!.body.beginParse();
            expect(pauseSlice.loadUint(32)).toBe(0x514f0102);
            expect(pauseSlice.loadUintBig(64)).toBe(3n);
            expect(pauseSlice.loadUintBig(64)).toBe(BigInt(BASE_TIME));

            const lowGasUnpause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.01') },
                { $$type: 'UnpauseOracle', queryId: 99n },
            );
            expect(lowGasUnpause.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Insufficient gas'],
            });

            const doublePause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'PauseOracle', queryId: 4n },
            );
            expect(doublePause.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Already paused'],
            });

            const blockedUpdate = await submitRoot({ epoch: 1n });
            expect(blockedUpdate.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Oracle is paused'],
            });

            const badUnpause = await oracle.send(
                stranger.getSender(),
                { value: toNano('0.05') },
                { $$type: 'UnpauseOracle', queryId: 5n },
            );
            expect(badUnpause.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Only guardian'],
            });

            const unpause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'UnpauseOracle', queryId: 6n },
            );
            expect(unpause.transactions).toHaveTransaction({ to: oracle.address, success: true });
            const unpauseTx = findTransaction(unpause.transactions, { to: oracle.address, success: true });
            const unpauseExt = unpauseTx!.outMessages.values().find((m) => m.info.type === 'external-out');
            expect(unpauseExt).toBeDefined();
            const unpauseSlice = unpauseExt!.body.beginParse();
            expect(unpauseSlice.loadUint(32)).toBe(0x514f0103);
            expect(unpauseSlice.loadUintBig(64)).toBe(6n);
            expect(unpauseSlice.loadUintBig(64)).toBe(BigInt(BASE_TIME));

            const lowGasPause = await oracle.send(
                guardian.getSender(),
                { value: toNano('0.01') },
                { $$type: 'PauseOracle', queryId: 100n },
            );
            expect(lowGasPause.transactions).toHaveTransaction({
                to: oracle.address,
                success: false,
                exitCode: OE['Insufficient gas'],
            });

            const resumed = await submitRoot({ epoch: 1n });
            expect(resumed.transactions).toHaveTransaction({ to: oracle.address, success: true });
        });
    });

    describe('0x00/0x01 domain-separated SHA-256 Merkle inclusion verifier', () => {
        const ts = BigInt(BASE_TIME);
        const entries = [
            { addr: addrHash('btc:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa'), score: 48n, grade: GRADE_C, ts },
            { addr: addrHash('eth:0x00000000219ab540356cbb839cbe05303d7705fa'), score: 85n, grade: GRADE_F, ts },
            { addr: addrHash('sol:Vote111111111111111111111111111111111111111'), score: 12n, grade: GRADE_A, ts },
            { addr: addrHash('xrpl:rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh'), score: 0n, grade: GRADE_U, ts },
            { addr: addrHash('ton:EQBJLEGjCAaZ7hLmW1LoJNa59nU6h4F56vhlk4s-4GKh9-55'), score: 65n, grade: GRADE_D, ts },
            { addr: addrHash('base:0x4200000000000000000000000000000000000006'), score: 25n, grade: GRADE_B, ts },
        ];

        it('matches off-chain 0x00 leaf hash bit-for-bit', async () => {
            const e = entries[0];
            expect(await oracle.getComputeExposureLeaf(e.addr, e.score, e.grade, e.ts)).toBe(
                offchainLeafHash(e.addr, e.score, e.grade, e.ts),
            );
        });

        it('verifies every leaf in an odd (3-leaf) and even (4-leaf) tree and rejects tampered inputs', async () => {
            // Odd 3-leaf tree (tests odd-node promotion without duplication).
            const three = entries.slice(0, 3);
            const leaves3 = three.map((e) => offchainLeafHash(e.addr, e.score, e.grade, e.ts));
            const tree3 = buildMerkleTreeV2(leaves3);
            await submitRoot({ epoch: 1n, attestationRoot: tree3.root });

            for (let i = 0; i < three.length; i++) {
                const e = three[i];
                const proof = encodeProofCell(tree3.proofs[i]);
                expect(
                    await oracle.getVerifyExposureInclusion(e.addr, e.score, e.grade, e.ts, proof),
                ).toBe(true);
            }

            // Tampered score/grade/address/timestamp all fail.
            const p0 = encodeProofCell(tree3.proofs[0]);
            expect(
                await oracle.getVerifyExposureInclusion(three[0].addr, 10n, GRADE_A, ts, p0),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(three[0].addr, 48n, GRADE_B, ts, p0),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(addrHash('btc:tampered'), 48n, GRADE_C, ts, p0),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(three[0].addr, 48n, GRADE_C, ts + 1n, p0),
            ).toBe(false);
            // Invalid score (>100) or mismatched score/grade band rejected immediately.
            expect(
                await oracle.getVerifyExposureInclusion(three[0].addr, 101n, GRADE_F, ts, p0),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(three[0].addr, 48n, GRADE_A, ts, p0),
            ).toBe(false);

            // Even 4-leaf tree including inconclusive grade 'U'.
            const leaves4 = entries.map((e) => offchainLeafHash(e.addr, e.score, e.grade, e.ts));
            const tree4 = buildMerkleTreeV2(leaves4);
            await submitRoot({ epoch: 2n, qreconHeight: 11_805n, attestationRoot: tree4.root });

            for (let i = 0; i < entries.length; i++) {
                const e = entries[i];
                expect(
                    await oracle.getVerifyExposureInclusion(
                        e.addr,
                        e.score,
                        e.grade,
                        e.ts,
                        encodeProofCell(tree4.proofs[i]),
                    ),
                ).toBe(true);
            }
        });

        it('rejects CVE-2012-2459 odd-node duplication and malformed / over-deep proofs', async () => {
            const three = entries.slice(0, 3);
            const leaves3 = three.map((e) => offchainLeafHash(e.addr, e.score, e.grade, e.ts));
            const tree3 = buildMerkleTreeV2(leaves3);
            await submitRoot({ epoch: 1n, attestationRoot: tree3.root });

            // Attack 1: attempt to prove odd leaf #2 via self-duplication step (sibling == L2).
            const dupProof = encodeProofCell([
                { isRightSibling: true, sibling: leaves3[2] },
                { isRightSibling: false, sibling: offchainNodeHash(leaves3[0], leaves3[1]) },
            ]);
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[2].addr,
                    three[2].score,
                    three[2].grade,
                    ts,
                    dupProof,
                ),
            ).toBe(false);

            // Attack 2: even if a malicious root WAS built by self-duplicating L2,
            // verify_exposure_inclusion rejects sibling == current as defense-in-depth.
            const selfDupRoot = offchainNodeHash(
                offchainNodeHash(leaves3[0], leaves3[1]),
                offchainNodeHash(leaves3[2], leaves3[2]),
            );
            await submitRoot({ epoch: 2n, qreconHeight: 11_802n, attestationRoot: selfDupRoot });
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[2].addr,
                    three[2].score,
                    three[2].grade,
                    ts,
                    dupProof,
                ),
            ).toBe(false);

            // Attack 3: malformed proof cell (256 bits instead of 257).
            const badBits = beginCell().storeUint(123n, 256).endCell();
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    three[0].score,
                    three[0].grade,
                    ts,
                    badBits,
                ),
            ).toBe(false);

            // Attack 4: malformed proof cell with 2 refs.
            const dummyRef = beginCell().storeUint(0, 8).endCell();
            const twoRefs = beginCell()
                .storeBit(true)
                .storeUint(123n, 256)
                .storeRef(dummyRef)
                .storeRef(dummyRef)
                .endCell();
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    three[0].score,
                    three[0].grade,
                    ts,
                    twoRefs,
                ),
            ).toBe(false);

            // Attack 5: exact MAX_MERKLE_DEPTH (32 steps) succeeds within TVM gas, while 33 fails closed.
            const maxDepthSteps: ProofStep[] = Array.from({ length: 32 }, (_, i) => ({
                isRightSibling: i % 2 === 0,
                sibling: addrHash(`depth-sibling-${i}`),
            }));
            let expectedDepth32Root = leaves3[0];
            for (const step of maxDepthSteps) {
                expectedDepth32Root = step.isRightSibling
                    ? offchainNodeHash(expectedDepth32Root, step.sibling)
                    : offchainNodeHash(step.sibling, expectedDepth32Root);
            }
            await submitRoot({ epoch: 3n, qreconHeight: 11_803n, attestationRoot: expectedDepth32Root });
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    three[0].score,
                    three[0].grade,
                    ts,
                    encodeProofCell(maxDepthSteps),
                ),
            ).toBe(true);

            const deepSteps: ProofStep[] = [
                ...maxDepthSteps,
                { isRightSibling: true, sibling: addrHash('depth-sibling-32') },
            ];
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    three[0].score,
                    three[0].grade,
                    ts,
                    encodeProofCell(deepSteps),
                ),
            ).toBe(false);

            // Attack 6: internal-node-as-leaf collision attempt (0x01 internal hash != 0x00 leaf hash).
            const internalNodeAsAddr = offchainNodeHash(leaves3[0], leaves3[1]);
            expect(
                await oracle.getVerifyExposureInclusion(
                    internalNodeAsAddr,
                    48n,
                    GRADE_C,
                    ts,
                    encodeProofCell([{ isRightSibling: true, sibling: leaves3[2] }]),
                ),
            ).toBe(false);

            // Attack 7: out-of-range TVM stack integers return false cleanly instead of throwing.
            expect(
                await oracle.getVerifyExposureInclusion(
                    (1n << 256n) - 1n, // max uint256 boundary (not in tree)
                    48n,
                    GRADE_C,
                    ts,
                    encodeProofCell(tree3.proofs[0]),
                ),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    48n,
                    GRADE_C,
                    1n << 64n, // exceeds uint64
                    encodeProofCell(tree3.proofs[0]),
                ),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    48n,
                    GRADE_C,
                    -1n,
                    encodeProofCell(tree3.proofs[0]),
                ),
            ).toBe(false);
            expect(
                await oracle.getVerifyExposureInclusion(
                    -1n,
                    48n,
                    GRADE_C,
                    ts,
                    encodeProofCell(tree3.proofs[0]),
                ),
            ).toBe(false);

            // Attack 8: exotic proof cells (Library exotic cell at depth 0 and nested at depth 1)
            // return false cleanly via XCTOS instead of throwing TVM exit 9 in CTOS.
            const exoticProofBits = new BitBuilder(8 + 256);
            exoticProofBits.writeUint(2, 8); // TVM Library exotic cell
            exoticProofBits.writeBuffer(Buffer.alloc(32, 0xcd));
            const exoticCell = new Cell({ exotic: true, bits: exoticProofBits.build() });
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    three[0].score,
                    three[0].grade,
                    ts,
                    exoticCell,
                ),
            ).toBe(false);

            const nestedExoticProof = beginCell()
                .storeBit(true)
                .storeUint(addrHash('nested-exotic-sibling'), 256)
                .storeRef(exoticCell)
                .endCell();
            expect(
                await oracle.getVerifyExposureInclusion(
                    three[0].addr,
                    three[0].score,
                    three[0].grade,
                    ts,
                    nestedExoticProof,
                ),
            ).toBe(false);
        });

        it('fails closed before initialization and while paused', async () => {
            const e = entries[0];
            // Before any root is anchored
            expect(
                await oracle.getVerifyExposureInclusion(e.addr, e.score, e.grade, e.ts, null),
            ).toBe(false);

            const leaf = offchainLeafHash(e.addr, e.score, e.grade, e.ts);
            await submitRoot({ epoch: 1n, attestationRoot: leaf });
            expect(
                await oracle.getVerifyExposureInclusion(e.addr, e.score, e.grade, e.ts, null),
            ).toBe(true);

            await oracle.send(
                guardian.getSender(),
                { value: toNano('0.05') },
                { $$type: 'PauseOracle', queryId: 99n },
            );
            expect(
                await oracle.getVerifyExposureInclusion(e.addr, e.score, e.grade, e.ts, null),
            ).toBe(false);
        });
    });
});
