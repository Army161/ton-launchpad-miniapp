# Security Audit Report — QRECON Cross-Chain Exposure Oracle & Status Proxy

- **Audit Date:** 2026-12-10 (Re-audited after PR #23 hardening fixes)
- **Auditor Persona:** `/security-auditor`
- **Branch / Scope:** `feat/qrecon-v2-exposure-oracle` (Component 1 of QRECON Network v2 Upgrade, ADR-016)
- **Target Modules Loaded in Full:**
  - `contracts/contracts/exposure_oracle.tact` (TON Cross-Chain Exposure Oracle, Tier 2 #8)
  - `contracts/tests/exposure_oracle.spec.ts` (22 Blueprint Sandbox tests)
  - `contracts/tact.config.json` & `contracts/scripts/sync-wrappers.mjs`
  - `api/qrecon-status.ts` (Read-only QRECON testnet status proxy)
  - `tests/qrecon-status.test.ts` (16 Vitest tests)
  - `docs/QRECON_NETWORK_SPEC.md`, `docs/DECISIONS.md`, `docs/SECURITY.md`, `docs/ENVIRONMENT.md`
- **Invariants Verified Preserved:**
  - V1 launchpad economics (`LaunchpadFactory`, `LaunchpadJetton`, `JettonWallet`) are byte-identical and untouched.
  - Zero private QRECON chain internals, private host IDs, local paths, mojibake, or secrets introduced into this public repository.
  - No mainnet deployment executed or authorized by this PR.

---

## Method & Threat Model

Every send path, cryptographic check, getter input, HTTP fetch, environment reader, and generated build artifact was audited against three concrete attacker classes:

1. **(a) Network attacker on the wire:**
   - Forging or replaying `UpdateOracleRoot` payloads across epochs, across domains, or across TON testnet/mainnet oracle deployments.
   - Submitting CVE-2012-2459 second-preimage or odd-node self-duplication Merkle proofs to `verify_exposure_inclusion`.
   - Padding threshold signatures with unregistered signer indices or malformed cell bit-lengths/refs.
   - Exploiting `/api/qrecon-status` via upstream HTML/XSS payloads, HTTP redirects or non-standard ports/paths (SSRF), oversized chunked/compressed response DoS, stalled upstream sockets, cache-busting floods, or divergent `/api/status` vs. `/api/entropy` responses.
2. **(b) Local attacker with workspace read access:**
   - Extracting secrets from tracked `.env.*` files, client `dist/` bundles, or documentation.
   - Attempting guardian abuse (`PauseOracle` / `UnpauseOracle`) to forge oracle roots, steal TON balance, or silence an already-triggered Canary Siren.
   - Discovering internal developer filesystem paths or private repository internals accidentally committed into generated build files or specifications.
3. **(c) Accidental disclosure:**
   - Forwarding upstream internal loopback peer lists (`peers: ["http://127.0.0.1:9101", ...]`) from public QRECON `/api/status`.
   - Logging upstream error bodies, stack traces, or credentials in serverless function logs.
   - Conflating `testnet` / `hybrid-classical-bridge-sig` readiness with audited post-quantum mainnet security, or claiming `operator-attested-qpu` provenance when zero hardware epochs exist.

---

## Severity-Ranked Findings

### F1 — Cross-chain oracle verifies classical Ed25519 bridge quorum (`hybrid-classical-bridge-sig`), not native TVM ML-DSA-65 — **HIGH** — **MAINNET BLOCKER (ACCEPTED FOR TESTNET)**
- **Location:** `contracts/contracts/exposure_oracle.tact:1-18`, `contracts/contracts/exposure_oracle.tact:304-330`
- **Concrete Risk:** TVM provides native Ed25519 verification (`CHKSIGNU` / `checkSignature`), not native FIPS 204 ML-DSA-65 lattice opcodes. Against a cryptographically relevant quantum computer (CRQC), Ed25519 bridge signatures alone do not provide post-quantum soundness; only QRECON Chain's native ML-DSA-65 leg provides post-quantum security until a hash-based STARK verifier is feasible on TON.
- **Specific Fix / Controls:** Explicitly document and label `ExposureOracle` as `testnet` / `hybrid-classical-bridge-sig`; require $t$-of-$n$ distinct registered Ed25519 signers (`2 <= t <= n <= 10`), network- and contract-bound domain separation (`"qrecon:v2:oracle:ton" || int32(networkId) || int8(workchain) || uint256(contractHash) || ...`), staleness TTL (`maxAge`), guardian pause circuit breaker, and off-chain FIPS 204 ML-DSA-65 fallback (`GET /v1/oracle/epoch/{epoch}`). Block mainnet deployment until external audit, PQ STARK upgrade path evaluation, and explicit founder `"MAINNET GO-LIVE APPROVED"`.

### F2 — Static validator signer set requires redeploy on key rotation or compromise — **MEDIUM** — **ACCEPTED FOR TESTNET (DEFERRED)**
- **Location:** `contracts/contracts/exposure_oracle.tact:231-280`
- **Concrete Risk:** `ExposureOracle` fixes `signers` immutably at `init` (eliminating guardian signer-takeover risk). If $\ge n - t + 1$ bridge keys are rotated or lost, the oracle cannot advance epochs until a new contract is deployed and downstream consumers migrate.
- **Specific Fix / Controls:** Guardian can trip `PauseOracle` immediately (failing `is_fresh()` and `verify_exposure_inclusion()` closed while preserving `is_siren_active()`). Add quorum-signed, timelocked signer rotation in a future audited revision before mainnet.

### F3 — Unbounded integer stack inputs to `verify_exposure_inclusion` could trigger TVM exit 5 instead of returning `false` — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:40-43`, `contracts/contracts/exposure_oracle.tact:486-507`
- **Concrete Risk:** Passing negative `addressHash` or `attestationTimestamp >= 2^64` directly into `.storeUint(...)` aborts getter execution with TVM exit 5 instead of failing closed (`false`).
- **Specific Fix:** Enforced explicit range bounds (`0 <= addressHash <= MAX_UINT256`, `0 <= attestationTimestamp <= MAX_UINT64`, deterministic score/grade band check) before building the leaf cell. Verified in `contracts/tests/exposure_oracle.spec.ts`.

### F4 — `ReserveExact` on a storage-depleted oracle could abort emergency `SIREN_TRIGGER` updates — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:353-361`, `contracts/contracts/exposure_oracle.tact:376-384`, `contracts/contracts/exposure_oracle.tact:399-407`
- **Concrete Risk:** If prolonged idle storage rent reduced contract balance below `ORACLE_MIN_STORAGE`, `nativeReserve(keep, ReserveExact)` could fail in TVM action phase (exit 37) and block an urgent Q-Day Siren update.
- **Specific Fix:** Switched to `nativeReserve(keep, ReserveAtMost)` paired with `SendRemainingBalance | SendIgnoreErrors`, preserving contract balance in normal operation while guaranteeing urgent updates commit even from depleted balance. Proven in `contracts/tests/exposure_oracle.spec.ts` ("commits urgent 10-of-10 Siren update and guardian pause even when storage rent depleted balance below ORACLE_MIN_STORAGE").

### F5 — Upstream QRECON `/api/status` includes internal loopback `peers` (`127.0.0.1:9101..9103`) and unvalidated fields — **MEDIUM** — **FIXED**
- **Location:** `api/qrecon-status.ts:107-223`, `api/qrecon-status.ts:265-298`
- **Concrete Risk:** Proxying upstream JSON directly would disclose internal loopback node topology and pass untrusted HTML or oversized payloads to Mini App clients; unvalidated `QRECON_API_URL` or HTTP redirects would introduce SSRF risk.
- **Specific Fix:** Implemented strict allowlist parsing (`parseQreconStatus`, `parseQreconEntropy`) stripping `peers` and unknown fields, rejecting `<`/`>` HTML characters, validating 64-hex hashes and `hardware + simulated <= epoch_blocks`, capping upstream reads at `64 KiB` and `5 s` (`AbortController`), setting `redirect: 'error'`, and enforcing strict HTTPS/public-hostname SSRF checks (`resolveUpstreamBaseUrl`). Verified by 16 tests in `tests/qrecon-status.test.ts`.

### F6 — Unauthenticated `GET /api/qrecon-status` lacks cross-instance per-IP rate limiting across cold instances — **LOW** — **ACCEPTED WITH DOCS (MITIGATED)**
- **Location:** `api/qrecon-status.ts:401-470`
- **Concrete Risk:** Warm serverless instances coalesce concurrent fetches and serve in-instance cached responses (`15 s` full / `5 s` partial) keyed by upstream origin regardless of query string, but distinct cold serverless instances share no cross-instance rate counter (same class as `docs/SECURITY.md` #24, which only names `/api/tokens/*`).
- **Specific Fix / Controls:** Endpoint is strictly read-only, holds zero secrets, enforces a `5 s` timeout, streaming `64 KiB` body cap, warm-instance coalescing/caching, and fails safe to `503 no-store`. Added an explicit Vercel Firewall per-IP rate-limit recommendation covering `/api/qrecon-status` (~120 req/min, or broadening `#24`'s rule to `/api/*`) in `docs/SECURITY.md` (`QO-06`).

### F7 — Generated Tact `.fif` file embeds local checkout path comment on line 1 (and manual PowerShell rewrite introduced UTF-8 mojibake) — **INFO** — **FIXED**
- **Location:** `contracts/scripts/sync-wrappers.mjs:25-33`, `contracts/build/ExposureOracle_ExposureOracle.fif:1`
- **Concrete Risk:** Raw Tact compilation inserts the developer's absolute checkout path in line 1 of `.fif`, disclosing local filesystem paths in a public repo; manual Windows-1252 editing previously corrupted UTF-8 `→` comments into mojibake.
- **Specific Fix:** Automated UTF-8-safe path normalization for `ExposureOracle_ExposureOracle.fif` directly inside `contracts/scripts/sync-wrappers.mjs` (`npm run build`), restoring clean UTF-8 arrows and guaranteeing rebuilds never re-introduce local paths.

### F8 — Cross-network replay when identical init params deploy on TON testnet and mainnet (PR #23 review) — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:189-245`
- **Concrete Risk:** `fromInit` derives the same TON contract address on testnet and mainnet when all init arguments match; binding only `(workchain, contractHash)` would allow testnet-signed roots to replay on mainnet.
- **Specific Fix:** Added non-zero `int32`-bounded `networkId` (`-3` TON testnet, `-239` TON mainnet) to `ExposureOracle.init`, `OracleInfo`, and the 121-byte SHA-256 signing digest. Verified via cross-network replay and `int32` range tests in `contracts/tests/exposure_oracle.spec.ts`.

### F9 — Full-body buffering via `response.arrayBuffer()` prior to `MAX_UPSTREAM_BYTES` check (PR #23 review) — **MEDIUM** — **FIXED**
- **Location:** `api/qrecon-status.ts:225-298`
- **Concrete Risk:** A chunked or compressed upstream response without `Content-Length` could exhaust serverless memory before the `64 KiB` check ran.
- **Specific Fix:** Replaced `response.arrayBuffer()` with incremental `readBoundedBytes` streaming over `response.body.getReader()`, cancelling the stream and aborting the fetch the instant accumulated bytes exceed `64 KiB`. Verified via chunked `ReadableStream` cancellation test in `tests/qrecon-status.test.ts`.

### F10 — False `crossChecked: true` on `/api/status` vs. `/api/entropy` mismatch & hardcoded QPU provenance when hardware count is zero — **MEDIUM** — **FIXED**
- **Location:** `api/qrecon-status.ts:340-399`
- **Concrete Risk:** Previously `/api/qrecon-status` overwrote `status.quantum` with `entropy.chain` without verifying equality and unconditionally returned `crossChecked: true` and `provenanceLevel: 'operator-attested-qpu'` even if the two endpoints disagreed or reported `0` hardware-seeded epochs.
- **Specific Fix:** Added explicit `entropyCountsEqual(entropy.chain, status.quantum)` comparison (degrading to `partial: true, crossChecked: false` with `s-maxage=5` and keeping `status.quantum` consistent with `height`/`tipHash` on mismatch) and derived `provenanceLevel` honestly (`'operator-attested-qpu'` only when `hardwareSeededEpochs > 0`, else `'simulated-only'`). Verified in `tests/qrecon-status.test.ts`.

### F11 — Cache-busting upstream DoS amplification, SSRF port/path/DNS gaps, non-2xx body leak, and `HEAD` body handling — **MEDIUM** — **FIXED**
- **Location:** `api/qrecon-status.ts:190-223`, `api/qrecon-status.ts:275-278`, `api/qrecon-status.ts:401-470`
- **Concrete Risk:** (1) Random query strings bypassed CDN `s-maxage=15` and triggered unthrottled upstream requests; (2) `resolveUpstreamBaseUrl` silently dropped non-root paths and permitted arbitrary non-443 ports, `.localdomain`/`.arpa` hosts, and invalid/numeric DNS labels; (3) `!response.ok` returned without cancelling `response.body` (Node `undici` socket leak); (4) `HEAD` wrote JSON bodies via `.json()`.
- **Specific Fix:** Added per-origin in-instance TTL caching (`15 s` / `5 s`) + in-flight promise coalescing (never caching `503`s), rejected non-default ports / non-root paths / `.localdomain` / `.arpa` / non-RFC-1123 labels / numeric TLDs, cancelled `response.body` and aborted `controller` on `!response.ok`, and switched `HEAD` responses to header-only `res.status(code).end()`. Verified in `tests/qrecon-status.test.ts`.

### F12 — `ExposureOracle` lacked `XCTOS` exotic-cell rejection in proof/signature parsing, `int32` `networkId` bounds, and non-zero `guardian`/`attestationRoot` checks; `QRECON_API_URL` missing from `docs/ENVIRONMENT.md` — **MEDIUM** — **FIXED**
- **Location:** `contracts/contracts/exposure_oracle.tact:40-43, 120-126, 248-250, 298, 326-331, 528-532`, `docs/ENVIRONMENT.md:37`, `.env.example:26`
- **Concrete Risk:** Calling ordinary `beginParse()` (`CTOS`) on a TVM exotic cell in `verify_exposure_inclusion` throws TVM exit 9 instead of returning fail-closed `false`; out-of-range `int257` `networkId` crashed `$ExposureOracle$_store` with raw TVM exit 5; a zero-hash `guardian` would permanently brick `PauseOracle`; zero `attestationRoot` could be anchored by a buggy relayer; undocumented `QRECON_API_URL` violated `CLAUDE.md`'s canonical environment map.
- **Specific Fix:** Replaced `beginParse()` with TVM `XCTOS` (`parseCellExoticSafe`) in both `verify_exposure_inclusion` (returning `false` cleanly on exotic cells at any depth) and `UpdateOracleRoot` (rejecting exotic signature cells with `"Invalid signature format"`), enforced `MIN_INT32 <= networkId <= MAX_INT32`, `parseStdAddress(guardian).address != 0`, and `msg.attestationRoot != 0`, documented storage-replenishment priority in handler comments and ADR-016, and documented `QRECON_API_URL` in `docs/ENVIRONMENT.md` and `.env.example`. Verified in `contracts/tests/exposure_oracle.spec.ts`.

---

## GA Gate Table

| Finding | Severity | Disposition | Unanimous-Vote Blocker? |
|---|---|---|---|
| **F1** (Classical Ed25519 bridge quorum vs. native PQ) | HIGH | MAINNET BLOCKER (Accepted for testnet) | **Yes — Mainnet GA** (No for testnet PR) |
| **F2** (Immutable signer set / no on-chain rotation) | MEDIUM | ACCEPTED FOR TESTNET (Deferred to v2.1) | No for testnet PR (Recommended before mainnet) |
| **F3** (Getter integer bounds) | MEDIUM | FIXED | Yes — Closed |
| **F4** (`ReserveAtMost` on low-balance Siren update) | MEDIUM | FIXED | Yes — Closed |
| **F5** (Allowlist schema + SSRF + `peers` stripping on proxy) | MEDIUM | FIXED | Yes — Closed |
| **F6** (Cross-instance per-IP firewall rate limit on `/api/qrecon-status`) | LOW | ACCEPTED WITH DOCS (Mitigated on warm instances) | No |
| **F7** (Automated UTF-8 `.fif` header normalization) | INFO | FIXED | No — Closed |
| **F8** (Explicit TON `networkId` binding for cross-network replay) | MEDIUM | FIXED | Yes — Closed |
| **F9** (Incremental streaming `64 KiB` cap on `/api/qrecon-status`) | MEDIUM | FIXED | Yes — Closed |
| **F10** (Active `/api/status`↔`/api/entropy` cross-check + honest `simulated-only` label) | MEDIUM | FIXED | Yes — Closed |
| **F11** (Warm-instance cache coalescing + strict SSRF port/path/DNS + body cancel + `HEAD`) | MEDIUM | FIXED | Yes — Closed |
| **F12** (`XCTOS` exotic-cell guard + `int32` `networkId` / non-zero `guardian` & `attestationRoot` + `ENVIRONMENT.md`) | MEDIUM | FIXED | Yes — Closed |

**Unanimous-Vote Blockers for Mainnet GA:** `F1` (external cryptographic + Tact smart-contract audit, PQ STARK migration assessment, explicit founder `"MAINNET GO-LIVE APPROVED"`).
**Unanimous-Vote Blockers for Testnet PR Merge:** `F3`, `F4`, `F5`, `F8`, `F9`, `F10`, `F11`, `F12` — **all resolved and verified**.

---

## Resolution Table

| Finding | Status | Evidence |
|---|---|---|
| **F1** | ACCEPTED (TESTNET) / BLOCKED (MAINNET) | Labeled `testnet` / `hybrid-classical-bridge-sig` in `contracts/contracts/exposure_oracle.tact`, `docs/DECISIONS.md` (ADR-016), `docs/QRECON_NETWORK_SPEC.md`; never deployed to mainnet. |
| **F2** | ACCEPTED (TESTNET) / DEFERRED | Documented in ADR-016 and `docs/SECURITY.md` (`QO-02`); guardian pause circuit breaker verified in `contracts/tests/exposure_oracle.spec.ts`. |
| **F3** | FIXED | `contracts/contracts/exposure_oracle.tact:486-507`; `contracts/tests/exposure_oracle.spec.ts` ("rejects CVE-2012-2459 odd-node duplication and malformed / over-deep proofs"). |
| **F4** | FIXED | `contracts/contracts/exposure_oracle.tact:353-407`; `contracts/tests/exposure_oracle.spec.ts` ("commits urgent 10-of-10 Siren update and guardian pause even when storage rent depleted balance below ORACLE_MIN_STORAGE"). |
| **F5** | FIXED | `api/qrecon-status.ts:107-223, 265-298`; `tests/qrecon-status.test.ts` (16/16 passing). |
| **F6** | ACCEPTED (DOCUMENTED) | Warm-instance coalescing/caching in `api/qrecon-status.ts:401-432`; Vercel Firewall `/api/*` guidance in `docs/SECURITY.md` (`QO-06`). |
| **F7** | FIXED | `contracts/scripts/sync-wrappers.mjs:25-33`; zero UTF-8 mojibake and zero local paths confirmed across tracked diff. |
| **F8** | FIXED | `contracts/contracts/exposure_oracle.tact:189-245`; cross-network (`-3` → `-239`) replay test in `contracts/tests/exposure_oracle.spec.ts`. |
| **F9** | FIXED | `api/qrecon-status.ts:225-298` (`readBoundedBytes`); chunked-stream cancellation test in `tests/qrecon-status.test.ts`. |
| **F10** | FIXED | `api/qrecon-status.ts:340-399`; mismatch & `simulated-only` tests in `tests/qrecon-status.test.ts`. |
| **F11** | FIXED | `api/qrecon-status.ts:190-223, 275-278, 401-470`; SSRF, coalescing/cache, `HEAD`, and non-2xx cancel tests in `tests/qrecon-status.test.ts`. |
| **F12** | FIXED | `contracts/contracts/exposure_oracle.tact` (`parseCellExoticSafe` / `XCTOS`, `MIN_INT32..MAX_INT32`, non-zero `guardian`/`attestationRoot`), `docs/ENVIRONMENT.md:37`, `.env.example:26`; exotic-cell (depth 0, depth 1, sig), init & zero-root tests in `contracts/tests/exposure_oracle.spec.ts`. |

---

## Consensus Vote

- **Testnet PR Merge (`feat/qrecon-v2-exposure-oracle` → `clawdbot-permanent`):** **APPROVE** (all blocking defects `F3`–`F5` and `F8`–`F11`, plus `F7` and `F12`, fixed and test-verified across 22 contract sandbox tests and 16 Vitest API tests; zero secrets, mojibake, or private internals exposed; V1 launchpad contracts untouched).
- **Mainnet Deployment of `ExposureOracle`:** **REJECT** until `F1` (external smart-contract audit + explicit founder `"MAINNET GO-LIVE APPROVED"`) is satisfied.
