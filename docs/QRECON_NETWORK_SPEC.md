# QRECON Network — Production-Capable Upgrade Specification (v2.0-rc1)

> **Transparency & Readiness Declaration**
> - **Current Network Status:** `qrecon-public-testnet-1` is a **public testnet with no monetary value**, operated across 3 Proof-of-Authority (PoA) validators. It is **not** a production mainnet, has **no** independent third-party cryptographic or smart-contract security audit sign-off, and has **no** live token price.
> - **Quantum Claims Boundary:** Post-quantum cryptography (PQC) is primary (NIST FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA), paired with hybrid classical + PQC constructions where migration or cross-chain verification risk exists. True quantum hardware elements are strictly bounded to **attested QRNG entropy harvesting** (operator-attested QPU provenance, not trustless quantum randomness). Every hardware entropy claim below cites a real IBM Quantum job ID or is explicitly labeled `simulated` / `future work`.
> - **Key Safety Invariant:** QRECON never requests, stores, logs, transmits, or outputs private keys, 12/24-word seed phrases, or raw unextracted quantum key material.

---

## 1. Verified Live Baseline

All live public figures below were verified directly against `https://www.qrecon.org/` and `https://fpsx6h4ncm6q.ample.run/` on **2026-12-10 (06:09–06:45 UTC)**.

### 1.1 Live Public Testnet (`https://fpsx6h4ncm6q.ample.run/`)

| Dimension | Verified Live Value | Readiness / Operational Note |
|---|---|---|
| **Chain ID / Ticker** | `qrecon-public-testnet-1` / `QRN` (`decimals: 8`, `"public testnet (no monetary value)"`) | `testnet` |
| **Observed Live Height** | Height `11,769` (`06:09 UTC`) → `11,785` (`06:42 UTC`); `tip_hash` at `11,785`: `d5ac9995290a9f36685832645be2d1c4946903772a5fda56b5556e38f67054ac` | Continuously advancing every `120 s` when idle |
| **Genesis** | `2026-11-23T21:51:43Z` (`1795470703`), hash `c0f2818b4438019414d3d16312eede8d61c70c1bfbaefee22bcf4780f0bbeead`, genesis allocation `1,000,000.00 QRN` (testnet only) | Single-operator testnet genesis |
| **Consensus & Validators** | Quantum-beacon Proof of Authority, **3 validators** | Longest valid chain wins; no BFT finality yet (`testnet`) |
| **Block Interval** | `10 s` active (`block_time: 10`), `120 s` idle (`empty_block_interval: 120`) | Verified consecutive empty blocks spaced by `120 s` |
| **Signatures** | `ML-DSA-65 (FIPS 204)`, `1,952 B` public key, `3,309 B` signature | v2 introduces mandatory FIPS 204 `context` domain separation |
| **Transactions / Mempool** | `0` confirmed transactions; `mempool: 0` | On-chain attestations, canaries, and playbooks are v2 additions |
| **Quantum Re-seeds (118 Epoch Blocks)** | `epoch_length: 100` (`height % 100 == 1`): **`24` hardware-seeded**, **`94` simulated** | All `24` live testnet hardware epochs (`5601`–`11301`) originate from `ibm_kingston` job **`dc7bqi5hdvas73btrth0`** (harvested `2026-12-01T12:27:24Z`, `monobit_ratio: 0.49952`, `64×4096` bits). Simulated epochs use `numpy-simulator` with `job_id: null`. |
| **Live Public Explorer Endpoints** | `200 OK`: `/api/status`, `/api/recent`, `/api/entropy`, `/api/block/<h>`, `/api/mempool`, `/api/config` | Versioned `/v1/*` API and `/v1/reseeds/<job_id>` are v2 additions |

### 1.2 Live Main Site (`https://www.qrecon.org/`) & Provenance Alignment

- **Live Scanner (`#/scan` & `#/result`):** Read-only, browser-side exposure scoring (`0–100`, Grades `A` 0–19 through `F` 80–100) for BTC, ETH, XRPL, and SOL public addresses/keys. Live BTC verification on `1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa` queried public `https://mempool.space/api/address/...` directly from the browser and returned `48/100 (C · Elevated)` across `67,817` transactions. Never requests private keys or seed phrases.
- **Canary Grid + Q-Day Siren (`#/chain`):** Currently `Arming` across BTC, ETH, XRP, and SOL (`"Registry publishes at funding"`). Zero tripwire addresses funded or published yet.
- **Verified Provenance Clarification:** The current `qrecon.org` UI displays historical devnet harvest metadata from **`ibm_fez`** (`job_id: "db6ootslf4us73c5mq9g"`, `2026-10-13T01:42:24Z`, `64×4096`, `monobit_ratio: 0.50366`), whereas live `qrecon-public-testnet-1` uses **`ibm_kingston`** (`job_id: "dc7bqi5hdvas73btrth0"`, `2026-12-01T12:27:24Z`, `monobit_ratio: 0.49952`). Both are real IBM Quantum jobs; v2 surfaces live re-seed provenance dynamically from `/v1/reseeds` while keeping historical devnet jobs clearly labeled as archived history.

---

## 2. Gap Analysis Against Full Tier 1 + Tier 2 Feature Set

| ID | Feature | Current Readiness | Verified Baseline Today | Target v2 Upgrade State | Testnet vs. Mainnet Boundary |
|---|---|---|---|---|---|
| **P0** | **Storage, DOM Safety, Anti-Grinding & Mempool Hardening** | `testnet` (hardening required) | Full-chain flat file + in-RAM state; unversioned API; v1 Merkle tree | Indexed disk-backed SQLite WAL + LRU block cache; strict CSP & text-node DOM rendering; strict `entropy_provenance` schema validation; `0x00`/`0x01` Merkle tree; indexed mempool | **Storage/DOM/mempool run on `testnet-1`**; header/Merkle consensus checks activate at `V2_ACTIVATION_HEIGHT` / `testnet-2` |
| **T1.1** | **Live Quantum Exposure Attestation Layer** | `testnet` (browser-only) | Read-only browser scanner; no on-chain attestation object | Typed `ATTEST_EXPOSURE` / `BATCH_ATTEST_EXPOSURE` tx, hybrid `ML-DSA-65 + Ed25519` (`ctx="qrecon:v2:attest"`), Merkle `attestation_root`, explorer receipts | **Runs on `testnet-2`**; paid SLA anchoring requires mainnet economics |
| **T1.2** | **On-Chain Canary Registry + Automatic Siren** | `not built` (`arming`) | 4 static UI tiles; 0 funded addresses; 0 watchers | `CANARY_REGISTER`, `CANARY_HEARTBEAT`, `SIREN_TRIGGER` requiring $M$-of-$N$ distinct-RPC watcher attestations + signed SSE/webhook alerts | **Runs on `testnet-2`** once funded across 4 chains; multi-operator watcher quorum for production |
| **T1.3** | **Continuous Hardware Entropy Feed** | `testnet` (partial) | `24` `ibm_kingston` epochs (`dc7bqi5hdvas73btrth0`) + `94` simulated; on-chain omits monobit/hash | Queryable `ENTROPY_HARVEST` objects with `job_id`, `backend`, `monobit_ratio`, SP 800-90B RCT/APT flags, `extracted_sha3_256`, commit-reveal beacon, `/v1/reseeds` | **Runs on `testnet-2`**; multi-validator QPU credentials & recurring QPU budget for production |
| **T1.4** | **PQ Migration Playbooks as On-Chain Objects** | `not built` | Static guidance strings in UI | `PLAYBOOK_PUBLISH` / `DEPRECATE` keyed by `(chain, address_class, grade_range, semver)`, ML-DSA-65 quorum + SLH-DSA cold root endorsement | **Runs on `testnet-2`**; multi-party governance council for mainnet |
| **T1.5** | **Agent-Native Query Interface (MCP-Compatible)** | `testnet` (partial REST) | Unversioned explorer routes; no OpenAPI, no agent registry, no MCP | `/v1/*` OpenAPI 3.1 + Streamable-HTTP/stdio MCP server (`qrecon-mcp`) + on-chain `AGENT_*` registry + read-only Vercel proxy (`GET /api/qrecon-status`) | **Runs on `testnet-1` / `testnet-2` immediately** |
| **T2.6** | **Quantum-Inspired Risk Index** | `experimental` | Not implemented | Deterministic density-operator $\rho$, von Neumann entropy $S(\rho)$, mutual information $I(A:B)$ worker + `RISK_INDEX_PUBLISH` + classical HHI/Pearson side-by-side | **Runs on `testnet-2` (`experimental`)**; 90-day empirical validation before `production candidate` |
| **T2.7** | **Critical-Infrastructure Exposure Feed** | `experimental` | Not implemented | Controlled `INFRA_REGISTER` / `INFRA_STATUS_UPDATE` with DNS TXT control verification, TLS `X25519MLKEM768` + wallet checks, 90-day CVD embargo hash mode | **Runs on `testnet-2`**; legal & Coordinated Vulnerability Disclosure policy for mainnet |
| **T2.8** | **Cross-Chain Exposure Oracle** | `testnet` (TON contract built in this repo) | Now implemented for TON in `contracts/contracts/exposure_oracle.tact` | Epoch Exposure & Canary Merkle Root signed by hybrid quorum (`ML-DSA-65` + `Ed25519` for TON / `secp256k1` for EVM) + `0x00`/`0x01` Merkle verifier + STARK upgrade path | **Runs on TON testnet immediately**; mainnet deploy gated on external audit + founder `"MAINNET GO-LIVE APPROVED"` |
| **T2.9** | **Agent-to-Agent Secure Channel** | `testnet` (primitives ready) | Not implemented | Ephemeral Hybrid `ML-KEM-768 + X25519` (NIST SP 800-227 combiner) + mutual `ML-DSA-65` auth + `AES-256-GCM` + metadata-only `CHANNEL_OPEN`/`CLOSE` logs | **Runs on `testnet-2` immediately** |
| **T2.10** | **Optional Privacy Routing Layer (Tor/Arti)** | `experimental` | Clearnet queries link IP ↔ searched address | Arti/Tor v3 `.onion` sidecar for `/v1/*` & MCP + fail-closed `--privacy-mode=tor` SDK + 2-byte SHA3 prefix k-anonymous bucket queries | **Runs on `testnet-1` / `testnet-2` immediately** |
| **T2.11** | **Optional ZK Verifiable Agent Actions** | `experimental` | Specification stage | Hash-based PQ STARK stack (RISC Zero zkVM or Plonky3) proving private grade or playbook compliance + `ZK_ATTESTATION` commitment + off-chain content-addressed proofs | **Runs on `testnet-2` (`experimental`)**; external soundness audit required before `production candidate` |

---

## 3. System Architecture & Cryptographic Tradeoffs

### 3.1 High-Level Upgraded Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients & Autonomous Agents"]
        WEB["qrecon.org Scanner & Command Center"]
        MINI["TON Launchpad Mini App (/api/qrecon-status)"]
        AGENT["AI Agents (MCP Client / SDK)"]
        PRIV["Tor / Arti SOCKS5h Privacy Client (.onion)"]
    end

    subgraph Edge["QRECON Edge & Query Layer"]
        API["Versioned REST /v1/* + MCP Server (OpenAPI 3.1)"]
        ONION["Arti / Tor v3 Hidden Service"]
        EXP["Explorer v2 (Safe DOM Receipt & Siren UI)"]
    end

    subgraph Core["QRECON Chain v2 (Height-Gated Activation / testnet-2)"]
        CONS["Quantum-Beacon PoA -> Multi-Operator BFT (Production Candidate)"]
        STORE["SQLite WAL + Compact CBOR + LRU Block Cache"]
        STATE["State Modules: Accounts | Agents | Attestations | Canaries | Entropy | Playbooks | Infra | RiskIndex | Channels | ZK"]
    end

    subgraph OffChain["Verifiable Off-Chain Workers"]
        QRNG["Hardware Entropy Harvester (IBM Quantum ibm_kingston / future QPUs + SP 800-90B)"]
        WATCH["Multi-RPC Canary Watchers (M-of-N BTC/ETH/XRPL/SOL)"]
        QRI["Quantum-Inspired Risk Index Worker (Density Operator + Classical Fallback)"]
        ZK["PQ STARK Prover (RISC Zero / Plonky3)"]
        RELAY["Cross-Chain Oracle Relayer (Hybrid Quorum)"]
    end

    subgraph ExternalChains["External Chains & Oracles"]
        TON["TON Network: contracts/contracts/exposure_oracle.tact (Ed25519 Quorum + 0x00/0x01 Merkle)"]
        EVM["Base / EVM: ExposureOracle (secp256k1 Hybrid -> STARK Verifier)"]
    end

    WEB --> API
    MINI --> API
    AGENT --> API
    PRIV --> ONION --> API
    EXP --> API
    API --> Core
    CONS --> STORE --> STATE
    QRNG -->|"ENTROPY_HARVEST (job_id + SP 800-90B)"| Core
    WATCH -->|"CANARY_HEARTBEAT / SIREN_TRIGGER"| Core
    QRI -->|"RISK_INDEX_PUBLISH"| Core
    ZK -->|"ZK_ATTESTATION"| Core
    Core --> RELAY
    RELAY --> TON
    RELAY --> EVM
```

### 3.2 NIST PQC Standards, Measured Benchmarks & Size vs. Verification Tradeoffs

Benchmarked on Python `cryptography 50.0.2` / `OpenSSL 4.0.3` (100-iteration averages, single CPU core):

| Primitive | NIST Standard | Public Key | Signature / Ciphertext | Measured Sign / Encap | Measured Verify / Decap | QRECON Role & Readiness |
|---|---|---|---|---|---|---|
| **ML-DSA-65** (`context=` verified) | **FIPS 204** (Cat 3) | `1,952 B` | `3,309 B` | `0.875 ms` | `0.161 ms` (`~6,200/s/core`) | Primary chain, attestation, canary, playbook, agent, & oracle root signature (`testnet` → `production candidate`) |
| **Ed25519** | **FIPS 186-5** | `32 B` | `64 B` | `0.032 ms` | `0.088 ms` | Hybrid classical leg + native TON TVM `CHKSIGNU` oracle verification (`production candidate`) |
| **Hybrid ML-DSA-65 + Ed25519** | FIPS 204 + FIPS 186-5 | `1,984 B` | `3,373 B` | `0.907 ms` | `0.248 ms` (`~4,030/s/core`) | **Default** for Agent Identity, Attestations, Infra Feed, and Cross-Chain Oracle envelopes |
| **ML-KEM-768** | **FIPS 203** (Cat 3) | `1,184 B` | `1,088 B` (`32 B` SS) | `0.039 ms` | `0.061 ms` | Agent-to-Agent Secure Channel ephemeral KEM (`testnet`) |
| **ML-KEM-1024** | **FIPS 203** (Cat 5) | `1,568 B` | `1,568 B` (`32 B` SS) | `0.053 ms` | `0.075 ms` | Optional high-assurance enterprise channel profile (`testnet`) |
| **Hybrid ML-KEM-768 + X25519** | FIPS 203 + RFC 7748 (SP 800-227) | `1,216 B` | `1,120 B` | `0.071 ms` | `0.093 ms` | **Default** Agent-to-Agent session handshake (`testnet`) |
| **SLH-DSA-SHA2-128s** | **FIPS 205** (Cat 1) | `32 B` | `7,856 B` | `~50–200 ms` (ref) | `~1–5 ms` (ref) | **Cold stateless hash-based root-of-trust ONLY** (governance playbook root, Canary Registry root, emergency agent recovery). Requires `liboqs` / Rust `slh-dsa` / OpenSSL 4.0 EVP binding. |

#### Engineering Analysis: ML-DSA-65 Size vs. Verification Tradeoff
1. **CPU verification is NOT the bottleneck:** Verifying `500` ML-DSA-65 transactions requires `500 × 0.161 ms = 80.5 ms` on a single core (`124 ms` for hybrid ML-DSA-65 + Ed25519) — under `1.5%` of a 10-second block interval.
2. **Wire bandwidth and disk storage ARE the bottleneck:**
   - Naive hex-JSON encoding repeats `3,904 B` hex public keys and `6,618 B` hex signatures in every signed object (`10,522 B` auth overhead per tx; `~11 KB` per empty block). At 500 tx/block, hex-JSON would exceed `5.5 MB/block`.
   - **Mandatory v2 Mitigations (3.1×–5.2× reduction):**
     1. **On-Chain Key Registry Indirection (`key_id = SHA3-256(pk_mldsa65 || pk_ed25519)`):** Validators and registered agents transmit only a `32 B` `key_id` instead of repeating `1,984 B` of public keys per block/tx.
     2. **Deterministic Binary CBOR (RFC 8949 Section 4.2)** for block storage and P2P gossip (halves signature encoding from `6,746 B` hex to `3,373 B` binary; empty block drops from `~11 KB` to `~3.55 KB`).
     3. **Batch Attestation Aggregation (`BATCH_ATTEST_EXPOSURE`):** High-volume scanner/infra workers submit a single hybrid signature (`3,373 B`) over a `0x00`/`0x01` Merkle root of up to `256` attestations, amortizing signature overhead to **`~13 B/attestation`**.
     4. **Optional Signature Pruning Beyond Finality:** Archive nodes retain every ML-DSA signature indefinitely; pruned light/edge nodes retain state roots + finality quorum proofs past `N = 100,000` blocks.
3. **Mandatory FIPS 204 Domain Separation (`context`):** Every ML-DSA-65 signature MUST pass an explicit domain `context` byte string preventing cross-message replay:
   - `b"qrecon:v2:block"`, `b"qrecon:v2:tx"`, `b"qrecon:v2:attest"`, `b"qrecon:v2:canary"`, `b"qrecon:v2:siren"`, `b"qrecon:v2:entropy"`, `b"qrecon:v2:playbook"`, `b"qrecon:v2:agent"`, `b"qrecon:v2:risk"`, `b"qrecon:v2:infra"`, `b"qrecon:v2:oracle"`, `b"qrecon:v2:channel"`, `b"qrecon:v2:zk"`.

### 3.3 Current Public Testnet vs. V2 Upgrade vs. Mainnet Economic Boundary

| Layer | Runs on `qrecon-public-testnet-1` Today | Requires `qrecon-testnet-2` / Height-Gated Upgrade | Requires Mainnet / Economic / Audit / Legal Gates |
|---|---|---|---|
| **Node & Explorer** | Indexed disk-backed storage + LRU cache, safe DOM Explorer + CSP, mempool DoS caps, Arti/Tor `.onion` read proxy, Vercel `/api/qrecon-status` proxy | Typed v2 tx envelope, `key_id` compact blocks, `0x00`/`0x01` Merkle roots, strict `entropy_provenance` consensus checks, commit-reveal beacon | Independent multi-operator validators (≥4–7 distinct operators), BFT finality (2/3 ML-DSA quorum), HSM/KMS validator key custody |
| **Core & Tier 2 Modules** | Off-chain Canary watcher prototype, `/v1/*` read API & MCP shim over `testnet-1`, TON testnet `ExposureOracle` (`exposure_oracle.tact` — built & sandbox-verified, pending live TON testnet deployment), Risk Index off-chain worker | On-chain `ATTEST_EXPOSURE`, `CANARY_*` + `SIREN_TRIGGER`, `ENTROPY_HARVEST`, `PLAYBOOK_*`, `AGENT_*`, `RISK_INDEX_PUBLISH`, `INFRA_*`, `CHANNEL_*`, `ZK_ATTESTATION` | External cryptographic & smart-contract audits, legal counsel sign-off on economic flows, staking/slashing parameters, founder `"MAINNET GO-LIVE APPROVED"` |

---

## 4. Canonical Data Structures & State Machine Specification

On QRECON Chain, native hashing uses **SHA3-256 (FIPS 202)**; cross-chain TON TVM Merkle roots use **SHA-256** (`HASHEXT_SHA256`) with identical `0x00`/`0x01` domain separation and odd-node promotion so TVM can verify inclusion proofs natively.

### 4.1 Domain-Separated Merkle Tree (`merkle_root_v2`, Mitigates CVE-2012-2459)

```python
LEAF_PREFIX = b"\x00"
NODE_PREFIX = b"\x01"
EMPTY_ROOT  = hashlib.sha3_256(b"qrecon:v2:empty-merkle").digest()

def merkle_leaf(item_bytes: bytes) -> bytes:
    return hashlib.sha3_256(LEAF_PREFIX + item_bytes).digest()

def merkle_root_v2(leaves: list[bytes]) -> bytes:
    if not leaves:
        return EMPTY_ROOT
    # Canonical uniqueness invariant: epoch exposure trees MUST deduplicate to at
    # most one latest attestation leaf per unique (target_chain, canonical_subject)
    # sorted by addressHash ascending so sibling == current can never occur legally
    # (consistent with TON ExposureOracle CVE-2012-2459 self-duplication rejection).
    layer = [merkle_leaf(x) for x in leaves]
    while len(layer) > 1:
        nxt = []
        for i in range(0, len(layer), 2):
            if i + 1 < len(layer):
                nxt.append(hashlib.sha3_256(NODE_PREFIX + layer[i] + layer[i + 1]).digest())
            else:
                # Promote odd node WITHOUT self-duplication (prevents CVE-2012-2459)
                nxt.append(layer[i])
        layer = nxt
    return layer[0]
```

### 4.2 Versioned Transaction Envelope (`v2`)

Addresses upgrade from `q` + 20 bytes (`testnet-1`) to **`q2` + 32 bytes hex (256-bit SHA3-256)** for 128-bit classical / ~85-bit quantum collision security.

```json
{
  "version": 2,
  "chain_id": "qrecon-testnet-2",
  "tx_type": "ATTEST_EXPOSURE",
  "sender_key_id": "<64-hex SHA3-256(pk_mldsa65 || pk_ed25519)>",
  "sender_pk_inline": null,
  "nonce": 42,
  "fee": 1000,
  "timestamp": 1796883100,
  "auth_scheme": "hybrid-mldsa65-ed25519",
  "sig_context": "qrecon:v2:attest",
  "payload": { "...": "type-specific canonical object" },
  "signature": {
    "mldsa65": "<6618-hex (3309 B)>",
    "ed25519": "<128-hex (64 B)>"
  }
}
```

*Invariant:* `sender_pk_inline` is allowed ONLY on initial `AGENT_REGISTER` or first-use unregistered accounts; once registered, `sender_pk_inline` MUST be `null` and validators resolve `(pk_mldsa65, pk_ed25519)` from the on-chain Key Registry. Both legs of `hybrid-mldsa65-ed25519` MUST verify.

### 4.3 Tier 1 Core On-Chain Objects

#### 4.3.1 Live Quantum Exposure Attestation (`ATTEST_EXPOSURE` / `BATCH_ATTEST_EXPOSURE`) — *Readiness: `testnet` target*

```json
{
  "attestation_id": "<64-hex SHA3-256(canonical_body)>",
  "subject_mode": "public_address",
  "target_chain": "btc",
  "subject": "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
  "subject_commitment": "<64-hex SHA3-256(target_chain || ':' || subject || ':' || salt_or_empty)>",
  "address_class": "p2pkh",
  "pubkey_exposed": true,
  "score": 48,
  "grade": "C",
  "inconclusive": false,
  "rules_version": "qrecon-rules-2.0.0",
  "history_provider": "mempool.space",
  "history_snapshot_height": 941200,
  "history_digest": "<64-hex SHA3-256 of normalized tx-history summary>",
  "findings": [
    { "code": "BTC_P2PKH_UNSPENT_LEGACY", "severity": "MEDIUM", "playbook_id": "pb:btc:p2pkh:v1" }
  ],
  "issued_at": 1796883100,
  "expires_at": 1797487900,
  "signer_agent_id": "<64-hex agent key_id>",
  "readiness_label": "testnet"
}
```

*Consensus Validation Rules:*
1. `target_chain` $\in$ `{"btc", "eth", "xrpl", "sol", "ton", "base"}`; `score` $\in [0, 100]$.
2. When `inconclusive == false`, `grade` MUST match deterministic score bands (`A`: 0–19, `B`: 20–39, `C`: 40–59, `D`: 60–79, `F`: 80–100); when `inconclusive == true`, score-band mapping is exempt and `grade` MUST be `"U"` regardless of `score` (preventing false-green grades during upstream RPC outages).
3. `subject_mode == "commitment_only"` anchors only `subject_commitment` (`subject: null`) for privacy-sensitive assessments.
4. Defense-in-depth ingestion filter MUST reject any payload matching BIP-39 mnemonic patterns, WIF prefixes (`5/K/L`), `xprv`/`tprv`, or raw 64-hex private key markers.
5. `signer_agent_id` MUST resolve to an `ACTIVE` registered agent holding capability `attest:write`.
6. Confirmed attestations anchor in block header `attestation_root` with explorer-visible receipts at `/receipt/<attestation_id>`.

#### 4.3.2 On-Chain Canary Registry + Automatic Siren (`CANARY_REGISTER`, `CANARY_HEARTBEAT`, `SIREN_TRIGGER`, `SIREN_RESOLVE`) — *Readiness: `testnet` target (pending funding)*

```json
{
  "canary_id": "canary-btc-nums-001",
  "target_chain": "btc",
  "address": "<funded public address once funding ceremony completes>",
  "exposed_pubkey_hex": "<hex secp256k1 or Ed25519 pubkey>",
  "construction_class": "nums",
  "difficulty_bits": null,
  "construction_proof_uri": "https://www.qrecon.org/.well-known/canaries/canary-btc-nums-001.json",
  "construction_proof_sha3": "<64-hex>",
  "funding_txid": "<target-chain txid>",
  "funded_amount_atomic": "100000",
  "min_confirmations": 1,
  "quorum_m": 2,
  "quorum_n": 3,
  "status": "ARMED",
  "label": "testnet-tripwire"
}
```

```json
{
  "siren_id": "<64-hex>",
  "canary_id": "canary-btc-nums-001",
  "target_chain": "btc",
  "spend_txid": "<64-hex spending tx on target chain>",
  "spend_block_height": 945000,
  "spend_block_hash": "<64-hex>",
  "confirmations_observed": 2,
  "amount_moved_atomic": "100000",
  "watcher_attestations": [
    {
      "watcher_agent_id": "<key_id_1>",
      "rpc_provider_id": "mempool-archive-1",
      "observed_at": 1796900000,
      "signature_mldsa65": "<6618-hex>"
    },
    {
      "watcher_agent_id": "<key_id_2>",
      "rpc_provider_id": "bitcoind-selfhosted-eu",
      "observed_at": 1796900004,
      "signature_mldsa65": "<6618-hex>"
    }
  ]
}
```

*Anti-False-Alarm Invariants:*
1. Lifecycle: `PENDING_FUNDING` → `ARMED` (verified `funding_txid` + exposed pubkey) → `TRIGGERED` (only when $\ge M$ distinct `ACTIVE` `canary:watch` agents using distinct `rpc_provider_id`s attest the identical `(canary_id, spend_txid, spend_block_hash)` at `confirmations_observed >= min_confirmations`).
2. Canonical watcher attestation preimage: each `watcher_attestations[k].signature_mldsa65` signs `CBOR_det({chain_id, canary_id, target_chain, spend_txid, spend_block_height, spend_block_hash, confirmations_observed, watcher_agent_id, rpc_provider_id, observed_at})` with FIPS 204 `ctx = b"qrecon:v2:siren"`; consensus rejects duplicate `watcher_agent_id` or duplicate `rpc_provider_id` entries.
3. `SIREN_TRIGGER` sets the corresponding bit in block header `siren_flags` (propagated cross-chain as `canaryAlertBitmap` to `ExposureOracle`), emits ML-DSA-signed SSE/webhook alerts, and flips `/.well-known/qrecon-status.json` to `"siren_state": "RED"`.

#### 4.3.3 Continuous Hardware Entropy Feed (`ENTROPY_HARVEST`) — *Readiness: `testnet` (live partial on `ibm_kingston`)*

```json
{
  "harvest_id": "<64-hex SHA3-256(canonical)>",
  "batch_id": "aedc705fe35a4795",
  "is_hardware": true,
  "source": "ibm-hardware",
  "provider": "ibm-quantum",
  "backend": "ibm_kingston",
  "job_id": "dc7bqi5hdvas73btrth0",
  "qubits": 64,
  "shots": 4096,
  "raw_bits": 262144,
  "extracted_bytes": 16384,
  "extractor": "sha256-2to1-v1",
  "monobit_ratio": 0.49952,
  "sp800_90b_rct_pass": true,
  "sp800_90b_apt_pass": true,
  "min_entropy_est_per_bit": 0.94,
  "extracted_sha3_256": "<64-hex commitment over extracted pool>",
  "harvested_at": "2026-12-01T12:27:24Z",
  "operator_key_id": "<64-hex validator key_id>",
  "provenance_claim_level": "operator-attested-qpu"
}
```

*Consensus & Anti-Grinding Rules:*
1. On **non-epoch blocks** (`height % 100 != 1`), `entropy_provenance` MUST be `[]` and `quantum_contribution` MUST be `""`.
2. On **epoch-start blocks** (`height % 100 == 1`), `len(entropy_provenance)` MUST be in `[1, 4]` and `source` MUST belong to the allowlist `{"ibm-hardware", "ionq-hardware", "quantinuum-hardware", "qiskit-aer-sim", "numpy-simulator"}`.
3. Whenever `is_hardware == true`, `job_id` MUST match `^[a-zA-Z0-9_-]{8,64}$`, `monobit_ratio` MUST lie in `[0.45, 0.55]`, and both NIST SP 800-90B health tests (`RCT`, `APT`) MUST pass.
4. **Multi-Validator Commit-Reveal Beacon & Withholding Penalty:** All $K$ active validators commit `SHA3-256(quantum_contribution_{e,v} || harvest_id_{e,v})` 10 blocks before epoch start and reveal at `e*100 + 1`, with the epoch beacon mixing all revealed contributions sorted by `validator_key_id` (plus an optional deterministic sequential delay / VDF post-mix). Missing a committed reveal is **not** a free choice: on `testnet-2`, consensus records an auditable `MISSED_REVEAL` fault and forfeits the validator's next epoch proposer slot (and triggers slashing/jailing in Phase 3 BFT mainnet). Only if **every** committed validator fails to reveal does the beacon fall back to `H("fallback", prev.beacon, prev.hash)` labeled `simulated-fallback`. *(Transparency note: a single-proposer commit-reveal with deterministic fallback retains 1-bit withholding bias; multi-validator commit-reveal + withholding penalty is mandatory before claiming full anti-grinding resistance.)*
5. **Verified Real IBM Quantum Job IDs:**
   - **`dc7bqi5hdvas73btrth0`** — `ibm_kingston`, harvested `2026-12-01T12:27:24Z`, `monobit_ratio: 0.49952`, active on **live `qrecon-public-testnet-1`** (`24` epochs).
   - **`db6ootslf4us73c5mq9g`** — `ibm_fez`, harvested `2026-10-13T01:42:24Z`, `monobit_ratio: 0.50366`, archived local devnet run.
   - Recurring harvests beyond these two are explicitly labeled `future work` until executed with verifiable QPU job IDs.

#### 4.3.4 Post-Quantum Migration Playbooks (`PLAYBOOK_PUBLISH` / `PLAYBOOK_DEPRECATE`) — *Readiness: `testnet` target*

```json
{
  "playbook_id": "pb:btc:p2pkh:exposed",
  "semver": "1.0.0",
  "target_chain": "btc",
  "address_classes": ["p2pk", "p2pkh_spent", "p2tr_keypath"],
  "grade_range": ["D", "F"],
  "status": "ACTIVE",
  "readiness_label": "production-guidance-classical-mitigation",
  "references": ["BIP-360", "NIST-FIPS-204"],
  "steps": [
    { "order": 1, "action": "GENERATE_FRESH_SEGWIT_V0", "detail": "Generate a fresh native SegWit (bc1q / P2WPKH) address on an offline/hardware signer; never reuse after spend.", "verifiable_check": "address.startsWith('bc1q') && tx_count == 0" },
    { "order": 2, "action": "SWEEP_UTXOS", "detail": "Consolidate funds in a single sweep while fees are normal; do not leave change on the exposed address.", "verifiable_check": "old_balance == 0" },
    { "order": 3, "action": "MONITOR_BIP360", "detail": "Track Bitcoin BIP-360 / P2QRH activation for post-quantum spend protection.", "verifiable_check": "playbook_watch_subscribed == true" }
  ],
  "rollback_notes": "Read-only guidance; target-chain transaction broadcast is irreversible.",
  "content_sha3": "<64-hex>",
  "governance_quorum_sigs": ["<2-of-3 ML-DSA-65>"],
  "slh_dsa_root_endorsement": "<optional FIPS 205 cold signature for major releases>"
}
```

---

## 5. Agent Identity Model, Key Rotation & Verification Flow

### 5.1 On-Chain Agent Registry (`AGENT_REGISTER`, `AGENT_ROTATE`, `AGENT_REVOKE`)

Every autonomous agent, scanner worker, canary watcher, or oracle relayer is anchored on-chain by **`agent_id = key_id = SHA3-256(pk_mldsa65 || pk_ed25519)`**:

```json
{
  "agent_id": "<64-hex key_id>",
  "display_name": "qrecon-watcher-eu-01",
  "org_domain": "qrecon.org",
  "pk_mldsa65": "<3904-hex (1952 B)>",
  "pk_ed25519": "<64-hex (32 B)>",
  "pk_mlkem768_static": "<2368-hex (1184 B) optional>",
  "recovery_pk_slhdsa_hash": "<64-hex SHA3-256(FIPS 205 cold recovery pubkey)>",
  "capabilities": ["attest:write", "canary:watch", "channel:peer"],
  "status": "ACTIVE",
  "registered_height": 12000,
  "valid_until_height": 145000,
  "previous_agent_id": null,
  "grace_until_height": null
}
```

### 5.2 Key Rotation & Emergency Revocation
1. **Scheduled Rotation (`AGENT_ROTATE`):** Dual-signed by BOTH outgoing `old_key` and incoming `new_key` under `ctx = b"qrecon:v2:agent"`. Old key enters `ROTATING` for `grace_window` (default `720` blocks) before transitioning to `RETIRED`. Historical receipt verification checks key validity at the attestation's block height $h$.
2. **Emergency Revocation (`AGENT_REVOKE`):** Zero grace window; authorized by EITHER the agent's offline **SLH-DSA (FIPS 205)** recovery key matching `recovery_pk_slhdsa_hash` OR a $2$-of-$3$ governance validator quorum.
3. **Never-Log Secret Hygiene:** Agent seeds live solely in OS keyring, HSM, or `0600` encrypted keystore; expanded handles are cached in memory and zeroized on exit.

### 5.3 End-to-End Verification Flow

```mermaid
sequenceDiagram
    participant U as User / Skeptical Verifier
    participant A as Registered Agent (ML-DSA-65 + Ed25519)
    participant C as QRECON Chain v2
    participant E as Explorer / MCP API

    A->>A: Read-only address scan & canonical ATTEST_EXPOSURE
    A->>A: Sign with ML-DSA-65 (ctx="qrecon:v2:attest") + Ed25519
    A->>C: POST /v1/tx (ATTEST_EXPOSURE)
    C->>C: Verify agent ACTIVE + capability + hybrid sig + score/grade invariants
    C->>C: Anchor in block H attestation_root (0x00/0x01 Merkle)
    U->>E: GET /v1/attestations/{id}?proof=true
    E-->>U: Receipt + Merkle branch + Block H header + Validator ML-DSA-65 sig + Agent PK
    U->>U: Verify offline: (1) Validator sig on header H, (2) Merkle path to attestation_root, (3) Agent hybrid sig
```

---

## 6. Agent-Native Query Interface (`/v1/*` REST + MCP + TON Launchpad Proxy)

### 6.1 Versioned QRECON Chain REST API Sketch (OpenAPI 3.1)

All responses emit `X-QRECON-Chain-Id`, `X-QRECON-Network-Type: testnet`, `X-QRECON-Tip-Height`, `ETag`, and `Cache-Control`. Strict validators return `400` JSON; token-bucket rate limiters return `429` with `Retry-After` while reserving priority capacity for read/Siren paths.

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /v1/status` | Public | Chain ID, height, tip hash, validator `key_id`s, Siren state, hardware vs. simulated epoch counts |
| `GET /v1/exposure/{chain}/{address}` | Public | Latest on-chain `ATTEST_EXPOSURE` + live read-only evaluation fallback |
| `GET /v1/attestations/{id}?proof=true` | Public | Canonical receipt + block header + `0x00`/`0x01` Merkle proof + signer agent pubkey |
| `GET /v1/attestations/bucket/{prefix4}` | Public | Privacy k-anonymous lookup returning all commitments sharing a 2-byte SHA3 prefix |
| `GET /v1/canaries` / `GET /v1/canaries/{id}` | Public | Canary Registry, funding txids, construction proofs, heartbeats, active `SIREN_TRIGGER` events |
| `GET /v1/siren/stream` | Public | Server-Sent Events (SSE) stream of `SIREN_TRIGGER` and `CANARY_HEARTBEAT` events |
| `GET /v1/entropy/beacon` | Public | Current beacon, epoch index, commit-reveal state, hardware vs. simulated ratio |
| `GET /v1/reseeds?hardware_only=true&cursor=` | Public | Cursor-paginated `ENTROPY_HARVEST` objects (`GET /v1/reseeds/{job_id}` by job ID) |
| `GET /v1/playbooks?chain=&grade=&version=` | Public | Signed PQ migration playbooks with governance & SLH-DSA endorsement |
| `GET /v1/agents/{key_id}` | Public | Agent public keys, capabilities, status, rotation history |
| `GET /v1/risk-index/{cluster_id}` | Public | Quantum-Inspired Risk Index snapshot + classical HHI/Pearson fallback + dataset hash |
| `GET /v1/infra?category=&status=` | Public | Critical-Infrastructure Exposure Feed (honoring CVD embargo commitments) |
| `GET /v1/oracle/epoch/{epoch}` | Public | Signed Cross-Chain Exposure & Canary Merkle Root + hybrid `Ed25519`/`secp256k1` + `ML-DSA-65` bundle |
| `POST /v1/tx` | Registered Agent Sig | Submit typed v2 transactions (`ATTEST_EXPOSURE`, `SIREN_TRIGGER`, `CHANNEL_OPEN`, `ZK_ATTESTATION`, etc.) |

### 6.2 TON Launchpad Read-Only Status Proxy (`GET /api/qrecon-status` in This Repo)

Implemented in `api/qrecon-status.ts` (tested by 16 Vitest tests in `tests/qrecon-status.test.ts`):
- Read-only (`GET`/`HEAD` only; `405` otherwise, with `HEAD` returning headers and no body), zero secrets, zero `VITE_*` exposure.
- Queries public QRECON testnet `/api/status` and `/api/entropy` with a `5 s` abort timeout, `redirect: 'error'`, incremental `ReadableStream` `64 KiB` cap, strict SSRF origin validation (HTTPS, default `:443`, root path, public DNS labels, no IP/local/internal/arpa hosts), non-2xx body cancellation, in-instance TTL caching (`15 s` full / `5 s` partial) with in-flight coalescing keyed by upstream origin (blocking cache-busting DoS amplification), and strict allowlist parsing (stripping internal loopback `peers`).
- Actively cross-checks `/api/entropy` against `/api/status`: when `/api/status` succeeds and `/api/entropy` matches identically, returns **HTTP `200`** (`partial: false, entropy.crossChecked: true, Cache-Control: s-maxage=15, stale-while-revalidate=30`); when `/api/status` succeeds but `/api/entropy` is unavailable, fails validation, or disagrees with `/api/status`, returns **HTTP `200`** with `partial: true, entropy.crossChecked: false` (`Cache-Control: s-maxage=5, stale-while-revalidate=15`) using `status.quantum` counts. Labels `provenanceLevel` honestly (`operator-attested-qpu` only when `hardwareSeededEpochs > 0`, otherwise `simulated-only`).
- Reserves **HTTP `503`** (`Cache-Control: no-store`, `Retry-After: 5`) with `{ ok: false, degraded: true, readiness: "testnet", ... }` (uncached) for `/api/status` outage/timeout/schema failure or invalid `QRECON_API_URL` configuration, never inventing chain metrics.

### 6.3 MCP Server Tool Manifest (`qrecon-mcp`, Streamable-HTTP & `stdio`)

Read-only tools require zero auth and operate identically over HTTPS or Tor/Arti `.onion`:
- `qrecon_get_exposure(chain, address_or_commitment, privacy_bucket=false)`
- `qrecon_get_attestation(attestation_id, include_proof=true)`
- `qrecon_get_canary_status(chain="all")`
- `qrecon_get_entropy_beacon(include_recent_reseeds=5, hardware_only=false)`
- `qrecon_get_reseed(job_id)`
- `qrecon_get_playbook(chain, grade, address_class=null)`
- `qrecon_get_risk_index(cluster_id)`
- `qrecon_get_infra_status(entity_id_or_domain)`
- `qrecon_verify_receipt(receipt_json)` — pure local FIPS 204 ML-DSA-65 + Merkle verifier
- `qrecon_submit_attestation(signed_tx_json)` — write tool accepting pre-signed transactions only (MCP server never handles private keys)

---

## 7. Explorer v2 Changes

1. **Strict Safe DOM Rendering & CSP:** Render all chain-sourced fields exclusively via `document.createElement` + `textContent` (zero raw `innerHTML` interpolation) under strict Content Security Policy (`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'`).
2. **Global Siren Banner:** Persistent status bar transitioning `CANARY GRID: ARMING` → `ARMED · ALL QUIET` → high-contrast crimson `Q-DAY SIREN TRIGGERED` with spend txid and multi-RPC watcher quorum proofs.
3. **Attestation Receipt Inspector (`/receipt/<id>`):** Displays score (`0–100`), grade (`A–F` or `U`), `rules_version`, Merkle inclusion proof, and independent signature verification status.
4. **Hardware vs. Simulated Entropy Ledger (`/reseeds`):** Filterable table cleanly separating `IBM HARDWARE` (`job_id`, `backend`, `monobit_ratio`, SP 800-90B pass indicators, `extracted_sha3_256`) from `SIMULATED (numpy-simulator)` with explicit `"operator-attested QPU harvest — not trustless randomness"` labeling.
5. **Playbook & Agent Registry Views + Persistent Testnet Watermark:** Inspect signed playbooks and agent keys alongside an always-visible `PUBLIC TESTNET · NO MONETARY VALUE` badge.

---

## 8. Tier 2 Mechanisms, Classical Fallbacks & Kill Criteria

### 8.1 Quantum-Inspired Risk Index (Tier 2 #6 — *Readiness: `experimental`*)
- **Why Classical Correlation Is Insufficient:** Pairwise Pearson correlation only measures linear bivariate co-movement and misses higher-order multi-asset contagion, regime shifts, and shared cryptographic key-exposure concentration.
- **Deterministic Construction:** Build standardized feature matrix $X \in \mathbb{R}^{m \times T}$ over sliding window $W$ and exposure-weighted Gram matrix $G = \frac{1}{T} W_e^{1/2} X X^\top W_e^{1/2}$. Clip negative numerical eigenvalues to enforce PSD ($G_+$), record spectral repair error $\epsilon_{\text{PSD}} = \|G - G_+\|_F / \|G\|_F$, normalize density operator $\rho = G_+ / \mathrm{Tr}(G_+)$ ($\rho \succeq 0, \mathrm{Tr}(\rho) = 1$), and compute normalized von Neumann entropy $\hat{S} = -\frac{1}{\ln m}\sum_k \lambda_k \ln \lambda_k$ and bipartite mutual information $I(A:B) = S(\rho_A) + S(\rho_B) - S(\rho_{AB})$. Anchor `RISK_INDEX_PUBLISH` with `input_dataset_sha3`, `epsilon_psd`, `qri_score`, and classical fallback metrics (`pearson_mean_abs`, `spearman_tail_dep`, `exposure_hhi`) in the same object.
- **Classical Fallback:** Weighted Pearson/Spearman correlation + HHI + exposed-supply ratio.
- **Kill Criteria:** Downgrade cluster to `classical_only` if $\epsilon_{\text{PSD}} > 10^{-6}$, worker compute $> 5\text{ s}$/cluster, $>10\%$ missing bars, or 90-day empirical backtest shows no lift over classical HHI/tail-dependence.

### 8.2 Critical-Infrastructure Exposure Feed (Tier 2 #7 — *Readiness: `experimental` → `testnet`*)
- **Controlled Registration:** Entities register via `INFRA_REGISTER` after proving domain/entity ownership via signed DNS TXT record `_qrecon-verify.<domain>`, or appear in passive-only public-endpoint feeds.
- **Measured Signals:** TLS 1.3 hybrid key-exchange (`X25519MLKEM768`), certificate chain PQC readiness, DNSSEC/RPKI, and published hot/cold wallet exposure grades.
- **CVD Embargo Mode:** Findings rated `D`/`F` for opted-in entities anchor ONLY `finding_commitment = SHA3-256(report || salt)` during a 90-day remediation window before optional reveal — preventing QRECON from publishing an attacker target list.
- **Classical Fallback:** Public opt-in directory + manual signed Readiness Reports.
- **Kill Criteria:** Suspend active probing immediately on any abuse complaint, legal notice, or false-positive rate $> 1\%$.

### 8.3 Cross-Chain Exposure Oracle (Tier 2 #8 — *Readiness: `testnet` — Implemented in This Repo*)
- **Cryptographic Constraint:** Neither TON TVM nor EVM currently provides gas-practical native FIPS 204 ML-DSA-65 verification.
- **TON Implementation (`contracts/contracts/exposure_oracle.tact`, ADR-016):**
  - Standalone Tact 1.6 contract completely decoupled from locked V1 launchpad economics (`LaunchpadFactory`, `LaunchpadJetton`, `JettonWallet` remain byte-identical).
  - Verifies $t$-of-$n$ distinct registered Ed25519 validator bridge keys (`2 <= t <= n <= 10`, matching TVM's low-gas `CHKSIGNU` tier) over the canonical 121-byte domain-separated, network- and contract-bound SHA-256 digest:
    $$\texttt{SHA256}(\texttt{"qrecon:v2:oracle:ton"} \parallel \text{int32(networkId)} \parallel \text{int8(workchain)} \parallel \text{uint256(contractHash)} \parallel \text{uint64(epoch)} \parallel \text{uint64(qreconHeight)} \parallel \text{uint256(attestationRoot)} \parallel \text{uint64(canaryAlertBitmap)} \parallel \text{uint64(issuedAt)})$$
    (where `networkId` is the explicit TON global ID, e.g. `-3` testnet or `-239` mainnet, preventing cross-network replay even when identical guardians and signers are deployed on both networks).
  - Enforces strict epoch monotonicity, non-regressing `qreconHeight` and `issuedAt`, staleness TTL (`maxAge`, recommended `3600 s`), future-skew cap (`300 s`), and a guardian-only emergency pause circuit breaker that fails closed on `is_fresh()` / `verify_exposure_inclusion()` while **never** silencing an active `is_siren_active()`.
  - Exposes `verify_exposure_inclusion(addressHash, score, grade, attestationTimestamp, proof)` implementing `0x00`/`0x01` domain-separated SHA-256 Merkle verification up to `MAX_MERKLE_DEPTH = 32` with `XCTOS` exotic-cell rejection and odd-node self-duplication rejection (`sibling != current`, mitigating CVE-2012-2459). Exact byte-for-byte big-endian TON encoding:
    - **`addressHash` (`uint256`, 32 B):** `SHA256(UTF8(lowercase(target_chain) + ":" + canonical_subject))` (big-endian unsigned 256-bit integer). Epoch TON trees MUST deduplicate to at most one latest leaf per unique `addressHash` (sorted ascending) so no duplicate leaves exist.
    - **Leaf hash (`57 B` = 456 bits):** `SHA256(0x00 || ASCII("qrecon:v2:leaf") [14 B] || uint256_be(addressHash) [32 B] || uint8(score) [1 B] || uint8(ascii_grade) [1 B] || uint64_be(attestationTimestamp) [8 B])`, where `ascii_grade` $\in \{65\text{ ('A')}, 66\text{ ('B')}, 67\text{ ('C')}, 68\text{ ('D')}, 70\text{ ('F')}, 85\text{ ('U')}\}$.
    - **Internal node hash (`65 B` = 520 bits):** `SHA256(0x01 || uint256_be(left) [32 B] || uint256_be(right) [32 B])`, promoting odd nodes directly without self-duplication.
    - **Proof encoding:** `null` for a single-leaf tree, or a singly linked chain of ordinary TVM cells (exotic cells fail closed to `false` via `XCTOS`) each containing `1-bit isRightSibling || 256-bit siblingHash || optional next ref`.
  - Explicitly labeled **`hybrid-classical-bridge-sig`** (`testnet`); upgradeable to STARK-of-ML-DSA quorum verification once Tier 2 #11 reaches production maturity.
- **Classical Fallback:** Off-chain `GET /v1/oracle/epoch/{epoch}` verified directly with ML-DSA-65 by clients.
- **Kill Criteria:** Automatic staleness freeze (`maxAge = 3600 s`) + guardian pause circuit breaker on relayer quorum split or upstream halt $> 30\text{ min}$.

### 8.4 Agent-to-Agent Secure Channel (Tier 2 #9 — *Readiness: `testnet` target*)
- **Handshake:** Initiator and responder verify each other's on-chain `ACTIVE` agent records, perform ephemeral Hybrid `ML-KEM-768 + X25519` key agreement authenticated by mutual `ML-DSA-65 + Ed25519` (`ctx = b"qrecon:v2:channel"`), and derive directional `AES-256-GCM` keys via **NIST SP 800-227** HKDF-SHA3-256 combiner over `(ss_mlkem768 || ss_x25519 || ct_mlkem768 || epk_mlkem768_A || epk_x25519_A || epk_x25519_B)` with `salt = transcript_hash`.
- **Metadata-Only On-Chain Log (`CHANNEL_OPEN` / `CHANNEL_CLOSE`):** Anchors only `(session_id, initiator_key_id, responder_key_id, transcript_hash, cipher_suite, expires_at)` (TTL $\le 900\text{ s}$). Zero plaintext, shared secrets, or ephemeral keys ever touch chain or logs.
- **Classical Fallback:** TLS 1.3 (`X25519MLKEM768` or `X25519`) + mutual ML-DSA-65 bearer proofs.
- **Kill Criteria:** Drop session on clock skew $> 30\text{ s}$, revoked agent key, AEAD failure, or nonce overflow; bypass on-chain open log if chain latency $> 2\times$ target block time.

### 8.5 Optional Privacy Routing Layer — Tor / Arti (Tier 2 #10 — *Readiness: `experimental` → `testnet`*)
- **Architecture:** Arti (Rust Tor) / Tor v3 `.onion` hidden service exposing read-only `/v1/*` and MCP HTTP endpoints. Client SDK ships `--privacy-mode=tor` routing via `socks5h://` (remote DNS inside Tor) plus 2-byte SHA3 prefix k-anonymous bucket lookups (`GET /v1/attestations/bucket/{prefix4}`) and fixed `4 KB` query padding.
- **Classical Fallback:** Clearnet HTTPS over VPN or self-hosted target-chain nodes.
- **Kill Criteria:** **Fail-closed by default** when `--privacy-mode=tor` is active (never silently downgrade to clearnet unless `--allow-clearnet-fallback` is explicitly passed); enforce Tor PoW defenses against circuit DoS.

### 8.6 Optional ZK Verifiable Agent Actions (Tier 2 #11 — *Readiness: `experimental`*)
- **Real Post-Quantum Proving Stack:** Hash-based transparent STARKs (**RISC Zero zkVM** or **Plonky3**, FRI over Poseidon2/SHA-256) with zero trusted setup and no elliptic-curve pairing assumptions (Groth16 compression wrappers are permitted ONLY as an explicitly labeled classical EVM gas-optimization layer).
- **On-Chain Anchoring (`ZK_ATTESTATION`):** Stores `(zk_id, stack_id, image_id, public_inputs_hash, proof_sha3_256, proof_uri, pq_soundness="hash-based-fri", agent_key_id)` on-chain; `100–250 KB` proofs live in content-addressed off-chain storage and are verified via `/v1/zk/verify` or local CLI.
- **Classical Fallback:** Standard transparent ML-DSA-65 attestations.
- **Kill Criteria:** Disable ZK submission automatically if proving latency $> 60\text{ s}$ on reference hardware, proof size $> 512\text{ KB}$, or any soundness CVE affects the pinned `image_id`.

### 8.7 Summary Kill-Criteria & Classical-Fallback Matrix

| Feature | Readiness | Classical Fallback | Hard Kill Criteria |
|---|---|---|---|
| T1.1 Exposure Attestation | `testnet` | Off-chain ML-DSA signed JSON receipts | RPC divergence $> 5\%$ or inconclusive rate $> 20\%$ |
| T1.2 Canary + Siren | `testnet` (unfunded) | Public address list + independent explorers | Suppress Siren unless $\ge M$ distinct RPC watchers confirm spend |
| T1.3 Hardware Entropy | `testnet` (partial) | OS CSPRNG + `numpy-simulator` labeled `simulated` | Reject harvest if SP 800-90B RCT/APT fails or monobit $\notin [0.45, 0.55]$ |
| T1.4 On-Chain Playbooks | `testnet` | Signed static bundle at `/.well-known/playbooks/` | Auto-deprecate on target-chain protocol break or key revocation |
| T1.5 Agent API / MCP | `testnet` | Static JSON + read-only `/api/qrecon-status` proxy | Shed write/MCP load (HTTP 429) while preserving Siren/read SLA |
| T2.6 Risk Index | `experimental` | Weighted Pearson/Spearman + HHI + exposed supply | $\epsilon_{\text{PSD}} > 10^{-6}$, compute $> 5\text{ s}$, or no 90-day empirical lift |
| T2.7 Infra Feed | `experimental` | Opt-in public directory + manual Readiness Reports | Halt active probing immediately on abuse report or FP rate $> 1\%$ |
| T2.8 Cross-Chain Oracle | `testnet` (TON ready) | Off-chain ML-DSA-65 `/v1/oracle/epoch` API | On-chain staleness freeze (`maxAge=3600s`) + guardian pause breaker |
| T2.9 ML-KEM Channel | `testnet` | TLS 1.3 (`X25519MLKEM768` / `X25519`) + ML-DSA tokens | Drop session on $>30\text{ s}$ skew, revoked key, or AEAD failure |
| T2.10 Tor/Arti Privacy | `experimental` | Clearnet HTTPS over VPN / self-hosted RPC | Fail-closed when `--privacy-mode=tor` (no silent clearnet downgrade) |
| T2.11 ZK STARK Actions | `experimental` | Transparent ML-DSA attestations | Disable if prove $> 60\text{ s}$, proof $> 512\text{ KB}$, or soundness CVE |

---

## 9. Protocol Security Hardening & Audit Checklist

### 9.1 Threat Model
1. **(a) Network attacker on the wire:** MitM on P2P gossip, mempool flooding, forged/replayed cross-chain oracle payloads, SSRF/redirect abuse on status proxies, IP-to-wallet surveillance on clearnet queries, and spoofed single-RPC Canary spend alerts.
2. **(b) Local attacker with host/workspace read access:** Unencrypted validator/agent keystores, memory/disk exhaustion under sustained traffic, and client DOM injection if untrusted chain strings are rendered unsafely.
3. **(c) Accidental disclosure:** Logging seeds/mnemonics/raw QRNG bytes, forwarding internal loopback peer addresses in public API proxies, or publishing unembargoed critical-infrastructure vulnerabilities.

### 9.2 Mandatory Protocol Security Controls & GA Gate Table

| Control ID | Requirement | Severity | Gate | Verification Method |
|---|---|---|---|---|
| **C1** | Strict consensus validation on `entropy_provenance` (empty on non-epoch blocks; allowlisted `source` & SP 800-90B bounds on epoch blocks; commit-reveal anti-grinding) | **HIGH** | **Testnet v2 Blocker** | Consensus negative unit tests |
| **C2** | Safe DOM construction (`textContent` only, zero `innerHTML`) + strict CSP on Explorer & status consumers | **HIGH** | **Testnet v2 Blocker** | XSS regression test + CSP header check |
| **C3** | Indexed disk-backed storage (SQLite WAL) + bounded LRU block cache + compact `key_id` CBOR blocks | **HIGH** | **Testnet v2 Blocker** | Soak test under sustained load (< 400 MB RSS) |
| **C4** | Cached mempool ML-DSA verification, per-sender pending caps, and IP token-bucket throttling | **HIGH** | **Testnet v2 Blocker** | Mempool flood benchmark |
| **C5** | Domain-separated `0x00`/`0x01` Merkle tree with odd-node promotion without duplication (CVE-2012-2459 mitigation) | **HIGH** | **Oracle & v2 Blocker** | Verified for TON in `contracts/tests/exposure_oracle.spec.ts` |
| **C6** | Pin authoritative QRECON / on-chain `AGENT` registry keys in offline report & receipt verifiers (reject untrusted self-embedded pubkeys) | **HIGH** | **Testnet v2 Blocker** | Forged-key verifier rejection test |
| **C7** | Non-empty FIPS 204 `context` domain separation on every ML-DSA-65 signature; contract-bound domain digest on cross-chain oracles | **MEDIUM** | **Testnet v2 Blocker** | Cross-domain & cross-instance replay tests (verified for TON) |
| **C8** | Strict allowlist validation, SSRF guard, body cap, and fail-safe `503` degradation on public API proxies | **MEDIUM** | **Verified (This PR)** | Verified in `tests/qrecon-status.test.ts` |
| **C9** | Multi-operator validator onboarding, BFT finality (2/3 ML-DSA quorum), HSM/KMS key custody | **HIGH** | **Mainnet Blocker** | Multi-operator rehearsal |
| **C10** | Independent external cryptographic & Tact/EVM smart-contract audits + explicit founder `"MAINNET GO-LIVE APPROVED"` | **HIGH** | **Mainnet Blocker** | Published third-party audit report & sign-off |

---

## 10. Prioritized Implementation Sequence & Observable Smoke-Test Checklist

### 10.1 Phased Rollout

| Phase | Deliverables | Exit Gate |
|---|---|---|
| **Phase 0 — Operational Hardening & Public-Safe TON Integration (Started in This PR)** | Public-safe QRECON v2 spec (`docs/QRECON_NETWORK_SPEC.md`), TON `ExposureOracle` (`contracts/contracts/exposure_oracle.tact` + 22 sandbox tests), read-only `GET /api/qrecon-status` proxy + 16 Vitest tests, `/security-auditor` review artifact; chain storage WAL + safe DOM Explorer + provenance validation on QRECON chain infra. | All Tact sandbox, Vitest, lint, and build checks pass; zero secrets or private internals leaked. |
| **Phase 1 — Tier 1 Core Protocol v2 (#1–#5)** | v2 CBOR/JSON tx dispatcher, `merkle_root_v2`, FIPS 204 `context`, `AGENT_*` registry & rotation, `ATTEST_EXPOSURE` + receipts, `CANARY_*` + multi-RPC `SIREN_TRIGGER`, enriched `ENTROPY_HARVEST` + SP 800-90B + commit-reveal, `PLAYBOOK_*`, `/v1/*` OpenAPI + `qrecon-mcp`, Explorer v2. | Full protocol & adversarial test suite passes; independent verifier checks receipts offline. |
| **Phase 2 — Tier 2 Differentiation (#6–#11)** | TON `ExposureOracle` (complete in Phase 0/this PR) + EVM mirror; Risk Index worker + classical fallback; Critical-Infra Feed + 90-day embargo mode; Hybrid `ML-KEM-768+X25519` channel; Arti/Tor `.onion` sidecar + k-anonymous buckets; RISC Zero / Plonky3 STARK `ZK_ATTESTATION` verifier. | Every novel mechanism's kill switch and classical fallback proven by automated tests. |
| **Phase 3 — Production / Mainnet Candidate** | Multi-operator validator set, BFT finality, HSM/KMS validator keys, Canary funding ceremony across BTC/ETH/XRPL/SOL, independent audits, legal review. | Zero open `HIGH` items in GA Gate Table; explicit founder `"MAINNET GO-LIVE APPROVED"`. |

### 10.2 Observable Smoke-Test Checklist

1. **Live Chain & Provenance Proxy (`tests/qrecon-status.test.ts`):** `GET`/`HEAD /api/qrecon-status` returns `200`, strictly omits internal loopback `peers`, separates `hardwareSeededEpochs` (`24`, `ibm_kingston` job `dc7bqi5hdvas73btrth0`) from `simulatedEpochs` (`94`, `job_id: null`), cross-checks `/api/entropy` against `/api/status` (flagging `partial: true, crossChecked: false` on divergence), labels `simulated-only` when hardware count is `0`, coalesces/caches across cache-busting query strings, cancels oversized streams incrementally at `64 KiB`, and degrades to `503` (`Cache-Control: no-store`) on timeout/outage/malformed JSON.
2. **TON Cross-Chain Exposure Oracle (`contracts/tests/exposure_oracle.spec.ts`):** Deploy 2-of-3 and 10-of-10 Ed25519 `ExposureOracle` in Blueprint Sandbox; verify off-chain 121-byte SHA-256 digest matches `get_signing_hash`; post quorum-signed `UpdateOracleRoot`; verify `is_fresh()`, `is_siren_active()`, depth-32 `0x00`/`0x01` Merkle proofs, and urgent 10-of-10 Siren update + guardian pause even after 10-year storage-rent depletion; confirm out-of-range `int32` `networkId`, zero `guardian`, zero `attestationRoot`, single-signer, forged sig, wrong-domain, cross-network (`-3` → `-239`), cross-instance replay, epoch replay, stale TTL (`>3600 s`), CVE-2012-2459 odd-node duplication, depth-33 proofs, and non-guardian pause all fail cleanly.
3. **Attestation Round-Trip & Offline Verification (Phase 1):** Registered agent signs `ATTEST_EXPOSURE` for `1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa` under `ctx="qrecon:v2:attest"`, anchors on-chain, and an independent offline verifier validates Validator ML-DSA-65 header sig + `0x00`/`0x01` Merkle path + Agent hybrid signature; 1-bit tamper fails.
4. **Canary Quorum & Anti-False-Alarm (Phase 1):** 1-of-3 watcher `SIREN_TRIGGER` does not flip Siren; 2-of-3 distinct-RPC watchers reporting identical spend txid flips Canary to `TRIGGERED`, sets `siren_flags` / `canaryAlertBitmap`, and emits signed SSE event.
5. **Playbook & Agent Key Rotation (Phase 1):** Publish signed `pb:btc:p2pkh:exposed@1.0.0`; dual-sign `AGENT_ROTATE` and verify grace window expiry; execute `AGENT_REVOKE` with SLH-DSA recovery key and confirm immediate rejection.
6. **Risk Index Fallback & Kill Switch (Phase 2):** Verify `Tr(rho) == 1.0 ± 1e-9` and classical HHI/Pearson fields present; inject degenerate matrix forcing $\epsilon_{\text{PSD}} > 10^{-6}$ and verify automatic downgrade to `classical_only`.
7. **Hybrid ML-KEM-768 + X25519 Channel (Phase 2):** Two registered agents exchange encrypted messages, log metadata-only `CHANNEL_OPEN`, and assert zero plaintext or shared-secret bytes exist in node DB or logs.
8. **Tor/Arti Fail-Closed Privacy (Phase 2):** Query `/v1/attestations/bucket/{prefix4}` over `socks5h://`; stop local Tor daemon and assert client fails closed without clearnet fallback.
9. **ZK STARK Attestation (Phase 2):** Generate hash-based STARK proof for a private address exposure grade, anchor `ZK_ATTESTATION`, verify without revealing the address, and assert tampered public inputs fail.
