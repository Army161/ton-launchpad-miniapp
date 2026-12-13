# PLAN.md — Master Roadmap

> TON Meme Coin Launchpad · V1 / V2 / V3

## Vision

Telegram-native meme coin launchpad on TON: create Jettons on a bonding curve, trade in-app, graduate liquidity to STON.fi.

## V1 — Live Operational (current sprint)

Engineering status is tracked in `docs/STATUS.md`; evidence in `docs/VERIFICATION.md`.

- [x] Mini App UI shell (Home, Create, Buy, Sell, Detail, My Tokens, Profile, nav)
- [x] Tact contracts: Factory, LaunchpadJetton (minter + curve), JettonWallet — sandbox-tested
- [x] TON Connect wallet integration (network pinned, return URL)
- [x] Telegram initData auth (no signup form)
- [x] 2% trading fee → 60% creator / 40% platform, on-chain
- [x] Graduation at 1,500 TON; contract seeds STON.fi and locks LP on-chain (ADR-009)
- [x] Live feeds: STON.fi, DexScreener, CoinGecko, TonAPI (fail safe)
- [x] Testnet gate (founder wallet), passed 2026-11-17
- [x] Mainnet factory deploy (after "MAINNET GO-LIVE APPROVED"), 2026-11-19, see `docs/STATUS.md`
- [ ] Vercel production on this code + BotFather; Cloudflare custom domain later

## V2 — Advanced Economics (documented, not built)

See fee mechanics section below.

## V3 — Growth & Listings

- GMGN / GeckoTerminal / DexScreener auto-submit
- Trending algorithm, social sharing rewards
- Creator analytics dashboard

## V2 Fee Mechanics (backlog — DO NOT BUILD IN V1)

### Full 2% fee model

| Component | Detail |
|-----------|--------|
| Total fee | 2% per trade |
| Split A (1%) | 60% creator · 40% platform (same as V1) |
| Split B (1%) | Split between cashback pool + LP reserve |
| Cashback | Distributed to active traders proportional to volume |
| LP reserve | Added to locked liquidity on STON.fi graduation |

### LP lock & milestone unlock

- LP tokens locked at graduation until market-cap milestone reached
- Creator optional toggle: max 50% of locked LP can be unlocked
- Unlock only in **10% increments** — never all at once (anti-liquidation)
- Platform creator decides whether to enable the 50% unlock option at token launch
- Clear UI disclosure: anti-rug, anti-honeypot policy

### Anti-abuse (V2)

| Threat | Mitigation |
|--------|------------|
| Rug pull | No owner mint; LP lock; immutable metadata |
| Honeypot | Sell path tested in contract; open source |
| MEV / bundles | Commit-reveal or private mempool partner |
| Vamp copies | Duplicate detection via metadata hash + creator signature |
| Liquidation events | 10% increment unlock cap |

### Listings & growth (V3)

- Auto-submit to GMGN, GeckoTerminal, DexScreener
- Trending algorithm based on volume + holder growth
- Creator analytics dashboard
- Multisig treasury upgrade for platform fees

## Milestones

| Milestone | Status |
|-----------|--------|
| Docs and control files | Done |
| Contracts + sandbox tests | Done |
| Wallet + auth | Done (live check pending) |
| Wire trading | Done (live check pending) |
| Testnet gate | Blocked on founder wallet |
| Mainnet deploy | Blocked on testnet gate + approval |
| Design pixel pass | Waiting for founder mockups |

## V1.1 candidates

- Indexer or DB for token history beyond recent factory transactions (the Explore page, search and filter, was built 2026-12-11; per-token trade history is indexed since 2026-12-13, ADR-015, but the token list still reads recent factory transactions)
- Upload rate limit, code-splitting, independent audit
