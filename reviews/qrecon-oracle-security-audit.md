# Security Audit Report — QRECON Cross-Chain Exposure Oracle & Status Proxy

- **Audit Date:** 2026-12-10
- **Auditor Persona:** `/security-auditor`
- **Branch / Scope:** `feat/qrecon-v2-exposure-oracle` (Component 1 of QRECON Network v2 Upgrade, ADR-016)
- **Target Modules Loaded in Full:**
  - `contracts/contracts/exposure_oracle.tact` (TON Cross-Chain Exposure Oracle, Tier 2 #8)
  - `contracts/tests/exposure_oracle.spec.ts` (21 Blueprint Sandbox tests)
  - `contracts/tact.config.json` & `contracts/scripts/sync-wrappers.mjs`
  - `api/qrecon-status.ts` (Read-only QRECON testnet status proxy)
  - `tests/qrecon-status.test.ts` (11 Vitest tests)
  - `docs/QRECON_NETWORK_SPEC.md`, `docs/DECISIONS.md`, `docs/SECURITY.md`
- **Invariants Verified Preserved:**
  - V1 launchpad economics (`LaunchpadFactory`, `LaunchpadJetton`, `JettonWallet`) are byte-identical and untouched.
  - Zero private QRECON chain internals, private host IDs, local paths, or secrets introduced into this public repository.
  - No mainnet deployment executed or authorized by this PR.

---

## Method & Threat Model

Every send path, cryptographic check, getter input, HTTP fetch, environment reader, and generated build artifact was audited against three concrete attacker classes:

1. **(a) Network attacker on the wire:**
   - Forging or replaying `UpdateOracleRoot` payloads across epochs, across domains, or across TON testnet/mainnet oracle deployments.
   - Submitting CVE-2012-2459 second-preimage or odd-node self-duplication Merkle proofs to `verify_exposure_inclusion`.
   - Padding threshold signatures with unregistered signer indices or malformed cell bit-lengths.
   - Exploiting `/api/qrecon-status` via upstream HTML/XSS payloads, HTTP redirects (SSRF), oversized response DoS, stalled upstream sockets, or cache-busting floods.
2. **(b) Local attacker with workspace read access:**
   - Extracting secrets from tracked `.env.*` files, client `dist/` bundles, or documentation.
   - Attempting guardian abuse (`PauseOracle` / `UnpauseOracle`) to forge oracle roots, steal TON balance, or silence an already-triggered Canary Siren.
   - Discovering internal developer filesystem paths or private repository internals accidentally committed into generated build files or specifications.
3. **(c) Accidental disclosure:**
   - Forwarding upstream internal loopback peer lists (`peers: ["http://127.0.0.1:9101", ...]`) from public QRECON `/api/status`.
   - Logging upstream error bodies, stack traces, or credentials in serverless function logs.
   - Conflating `testnet` / `hybrid-classical-bridge-sig` readiness with audited post-quantum mainnet security.

---

## Severity-Ranked Findings

### F1 — Cross-chain oracle verifies classical Ed25519 bridge quorum (`hybrid-classical-bridge-sig`), not native TVM ML-DSA-65 — **HIGH** — **MAINNET BLOCKER (ACCEPTED FOR TESTNET)**
- **Location:** `contracts/contracts/exposure_oracle.tact:1-16`, `contracts/contracts/exposure_oracle.tact:300-318`
- **Concrete Risk:** TVM provides native Ed25519 verification (`CHKSIGNU` / `checkSignature`), not native FIPS 204 ML-DSA-65 lattice opcodes. Against a cryptographically relevant quantum computer (CRQC), Ed25519 bridge signatures alone do not provide post-quantum soundness; only QRECON Chain's native ML-DSA-65 leg provides post-quantum security until a hash-based STARK verifier is feasible on TON.
- **Specific Fix / Controls:** Explicitly document and label `ExposureOracle` as `testnet` / `hybrid-classical-bridge-sig`; require $t$-of-$n$ distinct registered Ed25519 signers (`2 <= t <= n <= 10`), contract-bound domain separation (`"qrecon:v2:oracle:ton" || workchain || contractHash`), staleness TTL (`maxAge`), guardian pause circuit breaker, and off-chain FIPS 204 ML-DSA-65 fallback (`GET /v1/oracle/epoch/{epoch}`). Block mainnet deployment until external audit, PQ STARK upgrade path evaluation, and explicit founder `"MAINNET GO-LIVE APPROVED"`.

### F2 — Static validator signer set requires redeploy on key rotation or compromise — **MEDIUM** — **ACCEPTED FOR TESTNET (DEFERRED)**
- **Location:** `contracts/contracts/exposure_oracle.tact:223-267`
- **Concrete Risk:** `ExposureOracle` fixes `signers` immutably at `init` (eliminating guardian signer-takeover risk). If $\ge n - t + 1$ bridge keys are rotated or lost, the oracle cannot advance epochs until a new contract is deployed and downstream consumers migrate.
- **Specific Fix / Controls:** Guardian can trip `PauseOracle` immediately (failing `is_fresh()` and `verify_exposure_inclusion()` closed while preserving `is_siren_active()`). Add quorum-signed, timelocked signer rotation in a future audited revision before mainnet.

### F3 — Unbounded integer stack inputs to `verify_exposure_inclusion` could trigger TVM exit 5 instead of returning `false` — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:40-41`, `contracts/contracts/exposure_oracle.tact:479-488`
- **Concrete Risk:** Passing negative `addressHash` or `attestationTimestamp >= 2^64` directly into `.storeUint(...)` aborts getter execution with TVM exit 5 instead of failing closed (`false`).
- **Specific Fix:** Enforced explicit range bounds (`0 <= addressHash <= MAX_UINT256`, `0 <= attestationTimestamp <= MAX_UINT64`, deterministic score/grade band check) before building the leaf cell. Verified by `contracts/tests/exposure_oracle.spec.ts` ("rejects CVE-2012-2459 odd-node duplication and malformed / over-deep proofs").

### F4 — `ReserveExact` on a storage-depleted oracle could abort emergency `SIREN_TRIGGER` updates — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:338-346`, `contracts/contracts/exposure_oracle.tact:361-369`, `contracts/contracts/exposure_oracle.tact:384-392`
- **Concrete Risk:** If prolonged idle storage rent reduced contract balance below `ORACLE_MIN_STORAGE`, `nativeReserve(keep, ReserveExact)` could fail in TVM action phase (exit 37) and block an urgent Q-Day Siren update.
- **Specific Fix:** Switched to `nativeReserve(keep, ReserveAtMost)` paired with `SendRemainingBalance | SendIgnoreErrors`, preserving contract balance in normal operation while guaranteeing urgent updates commit even from depleted balance.

### F5 — Upstream QRECON `/api/status` includes internal loopback `peers` (`127.0.0.1:9101..9103`) and unvalidated fields — **MEDIUM** — **FIXED**
- **Location:** `api/qrecon-status.ts:103-180`, `api/qrecon-status.ts:185-239`
- **Concrete Risk:** Proxying upstream JSON directly would disclose internal loopback node topology and pass untrusted HTML or oversized payloads to Mini App clients; unvalidated `QRECON_API_URL` or HTTP redirects would introduce SSRF risk.
- **Specific Fix:** Implemented strict allowlist parsing (`parseQreconStatus`, `parseQreconEntropy`) stripping `peers` and unknown fields, rejecting `<`/`>` HTML characters, validating 64-hex hashes and `hardware + simulated <= epoch_blocks`, capping upstream reads at `64 KiB` and `5 s` (`AbortController`), setting `redirect: 'error'`, and enforcing HTTPS/public-hostname SSRF checks (`resolveUpstreamBaseUrl`). Verified by 11 tests in `tests/qrecon-status.test.ts`.

### F6 — Unauthenticated `GET /api/qrecon-status` lacks cross-instance per-IP rate limiting in code — **LOW** — **ACCEPTED WITH DOCS**
- **Location:** `api/qrecon-status.ts:262-322`
- **Concrete Risk:** Edge CDN caching (`s-maxage=15`) shields normal callers, but query-string cache-busting can trigger repeated upstream fetches (same class as `docs/SECURITY.md` #24).
- **Specific Fix / Controls:** Endpoint is strictly read-only, holds zero secrets, enforces a `5 s` timeout and `64 KiB` body cap, and fails safe to `503 no-store`. Covered by the existing recommended Vercel Firewall per-IP rate limit on `/api/*` (~120 req/min).

### F7 — Generated Tact `.fif` file embeds local checkout path comment on line 1 — **INFO** — **FIXED**
- **Location:** `contracts/build/ExposureOracle_ExposureOracle.fif:1`
- **Concrete Risk:** Raw Windows Tact compilation inserts the developer's absolute checkout path in line 1 of `.fif`, disclosing local filesystem paths in a public repo.
- **Specific Fix:** Normalized line 1 of `contracts/build/ExposureOracle_ExposureOracle.fif` to a repository-relative path and verified zero local paths remain across `contracts/build/ExposureOracle_*`, `src/contracts/ExposureOracle.ts`, and `docs/QRECON_NETWORK_SPEC.md`.

### F8 — Cross-network replay when identical init params deploy on TON testnet and mainnet (PR #23 review) — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:177-240`
- **Concrete Risk:** `fromInit` derives the same TON contract address on testnet and mainnet when all init arguments match; binding only `(workchain, contractHash)` would allow testnet-signed roots to replay on mainnet.
- **Specific Fix:** Added non-zero `networkId: Int as int32` (`-3` TON testnet, `-239` TON mainnet) to `ExposureOracle.init`, `OracleInfo`, and the 121-byte SHA-256 signing digest. Verified via cross-network replay tests in `contracts/tests/exposure_oracle.spec.ts`.

### F9 — Full-body buffering via `response.arrayBuffer()` prior to `MAX_UPSTREAM_BYTES` check (PR #23 review) — **MEDIUM** — **FIXED**
- **Location:** `api/qrecon-status.ts:215-268`
- **Concrete Risk:** A chunked or compressed upstream response without `Content-Length` could exhaust serverless memory before the `64 KiB` check ran.
- **Specific Fix:** Replaced `response.arrayBuffer()` with incremental `readBoundedBytes` streaming over `response.body.getReader()`, cancelling the stream and aborting the fetch the instant accumulated bytes exceed `64 KiB`. Verified via chunked `ReadableStream` cancellation test in `tests/qrecon-status.test.ts`.

---

## GA Gate Table

| Finding | Severity | Disposition | Unanimous-Vote Blocker? |
|---|---|---|---|
| **F1** (Classical Ed25519 bridge quorum vs. native PQ) | HIGH | MAINNET BLOCKER (Accepted for testnet) | **Yes — Mainnet GA** (No for testnet PR) |
| **F2** (Immutable signer set / no on-chain rotation) | MEDIUM | ACCEPTED FOR TESTNET (Deferred to v2.1) | No for testnet PR (Recommended before mainnet) |
| **F3** (Getter integer bounds) | MEDIUM | FIXED | Yes — Closed |
| **F4** (`ReserveAtMost` on low-balance Siren update) | MEDIUM | FIXED | Yes — Closed |
| **F5** (Allowlist schema + SSRF + `peers` stripping on proxy) | MEDIUM | FIXED | Yes — Closed |
| **F6** (Per-IP firewall rate limit on `/api/qrecon-status`) | LOW | ACCEPTED WITH DOCS | No |
| **F7** (Local checkout path in generated `.fif` comment) | INFO | FIXED | No — Closed |
| **F8** (Explicit TON `networkId` binding for cross-network replay) | MEDIUM | FIXED | Yes — Closed |
| **F9** (Incremental streaming `64 KiB` cap on `/api/qrecon-status`) | MEDIUM | FIXED | Yes — Closed |

**Unanimous-Vote Blockers for Mainnet GA:** `F1` (external cryptographic + Tact smart-contract audit, PQ STARK migration assessment, explicit founder `"MAINNET GO-LIVE APPROVED"`).
**Unanimous-Vote Blockers for Testnet PR Merge:** `F3`, `F4`, `F5`, `F8`, `F9` — **all resolved and verified**.

---

## Resolution Table

| Finding | Status | Evidence |
|---|---|---|
| **F1** | ACCEPTED (TESTNET) / BLOCKED (MAINNET) | Labeled `testnet` / `hybrid-classical-bridge-sig` in `contracts/contracts/exposure_oracle.tact`, `docs/DECISIONS.md` (ADR-016), `docs/QRECON_NETWORK_SPEC.md`; never deployed to mainnet. |
| **F2** | ACCEPTED (TESTNET) / DEFERRED | Documented in ADR-016 and `docs/SECURITY.md` (`QO-02`); guardian pause circuit breaker verified in `contracts/tests/exposure_oracle.spec.ts`. |
| **F3** | FIXED | `contracts/contracts/exposure_oracle.tact:479-488`; `contracts/tests/exposure_oracle.spec.ts` ("rejects CVE-2012-2459 odd-node duplication and malformed / over-deep proofs"). |
| **F4** | FIXED | `contracts/contracts/exposure_oracle.tact:338-346, 361-369, 384-392`; sandbox update & pause/unpause tests pass (21/21). |
| **F5** | FIXED | `api/qrecon-status.ts:103-239`; `tests/qrecon-status.test.ts` (11/11 passing: SSRF guard, HTML rejection, `peers` stripping, timeout abort, oversized body cap, `503 no-store`). |
| **F6** | ACCEPTED (DOCUMENTED) | Documented in `docs/SECURITY.md` (`QO-06`) under Vercel Firewall `/api/*` guidance. |
| **F7** | FIXED | Verified via repository grep confirming zero local paths or private host IDs in tracked diff. |
| **F8** | FIXED | `contracts/contracts/exposure_oracle.tact` (`networkId: Int as int32` in `init` + 121-byte digest); cross-network replay test in `contracts/tests/exposure_oracle.spec.ts`. |
| **F9** | FIXED | `api/qrecon-status.ts` (`readBoundedBytes` streaming cancellation); chunked-stream test in `tests/qrecon-status.test.ts` (12/12 passing). |

---

## Consensus Vote

- **Testnet PR Merge (`feat/qrecon-v2-exposure-oracle` → `clawdbot-permanent`):** **APPROVE** (all blocking defects `F3`–`F5` fixed and test-verified; zero secrets or private internals exposed; V1 launchpad contracts untouched).
- **Mainnet Deployment of `ExposureOracle`:** **REJECT** until `F1` (external smart-contract audit + explicit founder `"MAINNET GO-LIVE APPROVED"`) is satisfied.
