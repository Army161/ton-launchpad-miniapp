# DECISIONS.md — architecture decisions

## ADR-001 Retain React + TypeScript + Vite

Reason: existing production architecture, TON Connect compatibility, lower regression risk, faster verified launch.

## ADR-002 Rewrite the contracts on TEP-74 with the minter as the curve (2026-09-22)

The previous contracts refunded the whole contract balance to every buyer, paid TON for forged sell notifications and
never minted tokens. They could not be patched safely. The minter now is the curve, sells are burns verified by
recomputing the seller's wallet address, and the reserve is locked with `nativeReserve`. Economics unchanged.
Consequence: addresses from the old factory (never deployed) are irrelevant; wallets show a sell as a "burn".

## ADR-003 No database for V1

Tokens are discovered from the factory's on-chain transactions and verified by address derivation; sessions are
stateless JWTs. The JSON-file store (ephemeral on Vercel) and the unverified wallet-link endpoint were removed.
Revisit when V1.1 needs history, search or more than the ~100 most recent factory transactions (see STATUS).

## ADR-004 Rounding favours the pool

Fee = ceil(2%); payouts round down. This moves at most a nanoton per trade toward the pool and makes insolvency
through repeated tiny trades impossible (tested). Not an economics change.

## ADR-005 Graduation via a liquidity manager wallet (custodial window) — superseded by ADR-009

On-chain STON.fi seeding from Tact could not be verified in the sandbox. V1 sends graduated liquidity to a liquidity
manager fixed at factory deploy (default: the deployer wallet); the keeper script seeds the STON.fi v2 pool and can
send the LP to the zero address. Trust: between `Migrate` and pool creation the liquidity manager holds the funds.
**Founder decision pending:** confirm the liquidity manager wallet and that LP is locked (SPEC says "locked LP").
V2: trustless on-chain migration.

## ADR-006 Deterministic token addresses from (factory, creator, salt)

The client derives the new token's address before sending, so it can wait for exactly that contract. A reused salt
refunds the creator and changes nothing.

## ADR-007 Operator scripts refuse mainnet without explicit approval

`deploy:mainnet`, `graduate --execute` on mainnet and `launch-production.sh` require `MAINNET_GO_LIVE_APPROVED=yes`,
set only after the founder writes "MAINNET GO-LIVE APPROVED".

## ADR-008 Referral share on buys, funded from the platform share

Decided by the founder on 2026-09-27 (option "Platform share"). A `Buy` may name a `referrer`; it receives 20% of the
trade fee, taken from the platform's 40%, so the split on a referred buy is creator 60 / platform 20 / referrer 20.
The creator's income never changes. Sells, self-referrals and cuts below `REFERRAL_DUST` (0.0005 TON) pay no referrer;
the cut stays with the platform. The threshold comes from sandbox measurements: a fee message costs about
0.00008 TON (forward + receive), so smaller payouts would be mostly gas. Added before the contract freeze because
changing `Buy` after deploy would need a new factory.

## ADR-009 Graduation seeds STON.fi on-chain; LP locked; no custodial window

Decided by the founder on 2026-11-05 (option "Build on-chain"), replacing ADR-005 before any factory deploy.
`Migrate` sends both legs of a STON.fi v2 `provide_lp` from the token contract: the remaining supply is minted to
the router's jetton wallet (`transfer_notification` carries the payload) and the reserve goes through the router's
pTON wallet (`ton_transfer`, op 0x01f3835d). Layouts follow `@ston-fi/sdk` 2.7 (`RouterV2_1`, `PtonV2_1`). The router
and its pTON wallet are fixed at factory deploy (`DexConfig`); the deploy script checks the router is v2
constant-product with pool creation on and that the pTON master maps the router to that pTON wallet.

- LP goes to the zero address, so the pool's liquidity is locked from the moment it exists.
- `min_lp_out` is 99% of a fresh pool's `sqrt(ton × tokens)`. A pool that already holds liquidity at a different
  price mints less, so STON.fi does not add the liquidity: it parks both legs in the liquidity manager's LP account
  on that pool (corrected 2026-11-12 from STON.fi's source; earlier text said "refunds"). ADR-010 makes this case
  unreachable before graduation.
- Refunds and bounced legs go to the liquidity manager, the only remaining trust point, used only on that failure
  path (`graduate.ts --fallback`).
- 0.65 TON of the reserve pays the DEX gas, so the trigger needs only 0.05 TON and anyone can run it.
- The sandbox has no STON.fi contracts, so tests check the exact messages sent; the testnet rehearsal must show a real
  pool with LP at the zero address before mainnet (`docs/VERIFICATION.md`).

## ADR-010 The router's jetton wallet is closed until graduation (router wallet guard)

Decided 2026-11-12, before any factory deploy. Found while checking ADR-009 against STON.fi v2's source: tokens are
transferable during the curve, so anyone could create the token/TON pool on the configured router early, at a
skewed price, for about 1 TON of gas. Every graduation would then miss `min_lp_out` and land in the liquidity
manager's LP account instead of a locked pool. STON.fi only adds a token to a pool from a `transfer_notification`
sent by that token's jetton wallet owned by the router, so that one wallet is the choke point.

- `JettonWallet` takes the token's router as a third init field (it changes every wallet address; clients pass the
  router from `get_curve_state`). The router's own wallet starts with `get_dex_guard() = 0xFFFFFFFF` and refuses
  every incoming transfer ("DEX closed until graduation"); the sender keeps the jettons and gets the TON back.
- The graduation mint from the token contract opens it. For `DEX_LP_GUARD` (600 s) after that it still refuses
  transfers whose payload the router would read as `provide_lp` (first reference, first 32 bits, exactly as the
  router parses it), so nobody can race a deposit into the pool before the curve's own pair is added. Swaps (DEX
  sells) pass at once. Outgoing transfers from the router's wallet are never restricted.
- Every other wallet has guard 0 and behaves as plain TEP-74.
- `DEX_DEADLINE` goes from 15 minutes to 1 day, so a slow network cannot split the two legs (a late leg is refused by
  the router while the other stays in the token contract's LP account, which nobody can empty).
- A wallet bounce now also returns the unspent TON to the owner (a rejected sell used to leave about 0.07 TON in the
  seller's jetton wallet).
- Consequence for operators: the liquidity manager's fallback deposit (`provide_lp` from its own wallet) is refused for
  the first 10 minutes after migration; the graduation tool must wait for `get_dex_guard`.

## ADR-011 The mainnet factory may be deployed from a wallet app

Decided 2026-11-19. The deploy script signs with `DEPLOY_MNEMONIC` from a local file. The founder keeps his wallet
in Tonkeeper, could not do that step, and asked whether to send his recovery phrase in chat. A phrase in a file on a
machine that agents also work on, or in a chat, is a worse risk than anything the script protects against.

- `/deploy-factory` (served only where `VITE_FACTORY_DEPLOY_PAGE=on`) builds the same message as
  `contracts/scripts/deploy.ts`: 0.1 TON, bounceable, to the factory's address, with its state init and an empty
  body. The wallet app shows and signs it over TON Connect, on mainnet only.
- The owner is the connected wallet and, as the founder chose on 2026-11-18, also the liquidity manager. The treasury,
  the STON.fi router and its pTON master and wallet are pinned in `src/lib/factoryDeploy.ts` from the founder's message
  and the mainnet checks of 2026-11-14, and checked when the wallet connects and again right before every send and
  every retry: the pTON master on-chain must name the pinned wallet, and the STON.fi API must describe the router as
  the script requires (v2, type exactly `ConstantProduct`, pool creation on). Only if that API gives no answer at all
  within ten seconds does the page go on without it (its version and type cannot change); an answer that differs
  stops it before the wallet is asked.
- One send at a time. The page records the request in the browser's storage before the wallet opens. Until the wallet
  refuses it, the factory is seen on-chain, or the request's `validUntil` (ten minutes) plus two minutes has passed,
  the page only verifies and offers no second send, also after a reload. A second send would deploy nothing and leave
  another 0.1 TON in the factory.
- After the send the page verifies `get_factory_info` as the script does, and the owner as well.
- The approval rule is unchanged: the page is used only after the testnet gate and "MAINNET GO-LIVE APPROVED"
  (ADR-007). It is not served in Production. Anyone who opens it with another wallet deploys a factory of their own at
  another address, which the app never lists.
- Consequence: no `deployed.mainnet.json` is written; the factory address and transaction go into `docs/STATUS.md`
  and `docs/VERIFICATION.md` by hand.

## ADR-012 Token images: Blob storage, and free AI images through Vercel AI Gateway

Decided 2026-11-19, on the founder's ask for "a real upload and image generator" that makes free images with the
models people know (Gemini Nano Banana, ChatGPT, Grok, Meta AI).

- Storage is one public Vercel Blob store (`launchpad-token-images`, connected to the project). Every stored file is
  named `<kind>/<UTC day>/<owner key>/<uuid>.<ext>` with kind `uploads` or `generated`. The owner key is a keyed hash
  of the Telegram id (HMAC-SHA256 with `JWT_SECRET`, 24 hex characters), not the id itself: the address is public and
  ends up in the token's on-chain metadata next to the creator's wallet (SECURITY #30). The function log ties a
  stored file to its Telegram id. A new `JWT_SECRET` renames the folders, so that day's counts start again.
- The generator is `POST /api/image/generate`. It calls Vercel AI Gateway, one account that serves all four model
  families, so there is one integration and one bill instead of four provider keys. On Vercel the function
  authenticates with the deployment's own OIDC token (the `x-vercel-oidc-token` request header), so no key is stored
  anywhere; `AI_GATEWAY_API_KEY` is read first if someone sets one. Models: `meta/muse-image-1.0`,
  `spacexai/grok-imagine-image`, `openai/gpt-image-1-mini` (medium quality) through the gateway's Images endpoint, and
  `google/gemini-2.5-flash-image` through Chat Completions with image output. `IMAGE_GEN_MODELS` narrows the list.
- "Free" means free for the creator. The platform pays the gateway per image (about 1 to 4 US cents, 2026-11-19
  catalog prices), so the feature is off unless `IMAGE_GENERATION=on` and it is bounded: `IMAGE_GEN_USER_DAILY_LIMIT`
  (default 5) and `IMAGE_GEN_GLOBAL_DAILY_LIMIT` (default 50, at most 1000) per UTC day, one attempt per user every
  8 s. At the defaults the worst case is about 2 USD a day. The hard stop is a budget on the Vercel team's AI Gateway,
  which only the founder can set.
- There is no database (ADR-003), so the limits are counted from the stored files: one Blob `list` of the day's
  folder gives the user's and the global count. Two requests at the same instant can both pass, so a limit can be
  exceeded by the number of parallel requests; the cooldown keeps that small and the gateway budget bounds the money.
  The limits are therefore soft, for uploads too (which have no cooldown). The count and the file use one
  timestamp, so a request that crosses UTC midnight is filed in the day it was counted in.
- What is stored is never the provider's bytes: `sharp` turns them into a 512 px square JPEG (about 50 KB), which
  also proves they are an image. A token logo is shown at 40 to 96 px, and megabyte images would fill the store and
  slow every list.
- The same day folders give uploads a limit (10 per user, 300 for everyone per day), and an uploaded file must start
  with the bytes of the image type it declares. This closes SECURITY #13.
- `GET /api/image/selftest` exists because no tool can call the POST endpoint without a Telegram session. It runs one
  real image through the gateway, sharp and Blob, only on a Vercel preview and only with the key in `IMAGE_SELFTEST`
  (32+ characters); otherwise it answers 404. The key is set only while a check runs.
- Checked 2026-11-19 on a preview: without paid credits AI Gateway serves `spacexai/grok-imagine-image` and
  `openai/gpt-image-1-mini` and answers 403 for the Meta and Gemini models ("Free tier users do not have access to
  this model"). Until the team buys credits, `IMAGE_GEN_MODELS` names those two, so the form offers only what works.
  How many images the free tier allows is not documented where we looked; when it runs out the creator is told to
  upload or paste instead.
- Rejected: a provider key per model (four secrets, four bills); a free third-party image API with no account (no
  control over uptime, content or what happens to prompts); resizing in the browser (the raw image would still have to
  be stored or sent back through the 4.5 MB response limit).
- Consequence: prompts leave the platform (to Vercel and the chosen provider); `public/privacy.html` says so. The
  metadata still only stores an https URL, so the contracts and the token format are unchanged.

## ADR-014 The graduating buy opens the STON.fi pool itself (automatic graduation)

Decided by the founder on 2026-12-02 ("make migration fully automatic so it needs no manual step"). Under ADR-009 a
token stopped at `graduated` and its liquidity moved only when someone sent `Migrate`. That is permissionless, but in
practice it needed a person, a script (`graduate.ts`) or a keeper, and until then the token could not be traded
anywhere: the curve was closed and the pool did not exist.

- The buy that brings `realTonRaised` to 1,500 TON or more now runs the migration in the same transaction: it reserves
  only the storage buffer, pays the trade fees, sends both STON.fi `provide_lp` legs exactly as ADR-009 describes
  (same payloads, LP to the zero address, `min_lp_out`, refund to the liquidity manager, one-day deadline), then mints
  the buyer's tokens with what is left. When STON.fi processes both legs (seconds later), the pool exists with its LP burned; no further step is needed.
- The DEX gas still comes from the reserve (`DEX_MIGRATION_COST`, 0.65 TON), so the graduating buyer attaches the usual
  `BUY_GAS` and pays nothing extra; the unused part of the DEX budget (about 0.04 TON) comes back to them with the
  change. Measured in the sandbox: the graduating buy costs the buyer less than an ordinary buy's gas.
- Two different failures, handled differently:
  - Inside the buy (a check fails, or a send cannot be carried out in the action phase): the transaction is rolled
    back, so the token is not graduated and nothing is sent. Every send on the buy path carries
    `SendBounceIfActionFail`, so the buyer's TON bounces back to them minus gas instead of staying in the contract.
    A buy that fails its slippage check changes nothing, as before.
  - After the buy, in STON.fi (a DEX leg bounces, or the router refunds the provision): the buy has already succeeded
    and the token is graduated and migrated. A bounced jetton leg is re-minted to the liquidity manager and a bounced
    TON leg is forwarded to it ("Graduation liquidity (DEX bounced)"); a router refund also goes to the liquidity
    manager. The pool is then seeded by the fallback in `docs/EXECUTION.md`. Sandbox and fork tests cover both.
- `Migrate` stays as a permissionless fallback with the same checks; on the new code it can only answer
  "Already migrated". The bounce handler now only treats a bounce from the router's own jetton wallet as a failed DEX
  leg, so a buyer's mint is never redirected.
- `progressBps` reads 100% once graduated (it used to fall to 0 when the reserve left). Migration empties the curve's
  token reserve, so the app shows a migrated token's last curve price (virtualTon² / k) instead of no price.
- Contract change, so it needs a **new factory**. Tokens already launched on the first mainnet factory
  (`EQBJLEGj…-55`, deployed 2026-11-19) keep the ADR-009 code forever: they still stop at `graduated`. For them the
  token page shows "Open the STON.fi pool", which sends `Migrate` from any connected wallet (0.1 TON attached, unused
  part refunded); `graduate.ts` still works too. After the app switches to a new factory, the API still accepts
  tokens of the factories in `LEGACY_V1_FACTORIES`, so their token pages and the button keep working from a direct
  link; the Home list only lists launches of the configured factory.
- The app and API derive a token's address from its factory's code version: `src/lib/jettonVersions.ts` keeps the
  pre-ADR-014 token code (cell hash `7ee01e78…7929`) for the factories deployed before it (first mainnet factory,
  testnet factory) and uses the current code for every other factory. Without it, existing tokens would fail the
  API's address check and launches on the old factory would wait at the wrong address.
- Proof: sandbox tests (exact legs, gas, slippage failure, bounce fallback) and the mainnet-fork rehearsal
  (`npm run rehearse:fork`), which now sends no `Migrate` and requires the pool and the burned LP after the buy alone.

## ADR-015 Half of platform income buys and burns QRECON (fee splitter + burner)

Decided by the founder on 2026-12-06 (decision card: "Half of platform income"), after the contract audit of the same
day. Goal: tie QRECON to platform activity without changing the trade fee, the creator's 60% or the referrer's 20%.

- **Where the money comes from.** The next factory is deployed with `treasury` = a `PlatformFeeSplitter` contract
  (`contracts/contracts/qrecon_burn.tact`). Everything the platform earns arrives there: the 40% platform share of each
  trade fee (20% on a referred buy), the 0.05 TON launch fee, and small DEX excesses. The curve, factory and wallet
  code do not change (their build is byte-identical to PR #19's), so nothing in ADR-008, ADR-009, ADR-010 or ADR-014
  is re-opened.
- **The split.** `FlushFees`, which anyone may send with 0.05 TON once at least 5 TON is waiting, pays exactly 50%
  (`SPLIT_BURN_BPS` = 5000) of the balance above a 0.05 TON storage buffer to the `QreconBurner` and the rest to the
  platform wallet; the caller's unused gas goes back to them. Both payees and the ratio are fixed at deploy; there is
  no owner, setter, withdraw or upgrade. That is 0.4% of a trade without a referrer and 0.2% of a referred buy.
  Pooling first is deliberate: one STON.fi swap costs 0.2–0.3 TON of gas, more than the burn slice of most trades.
- **The burner.** Holds the burn budget; no message can send its TON anywhere but the QRECON curve or the STON.fi
  pool. The keeper (founder's wallet, fixed at deploy) names the QRECON minter once with `SetBurnToken`; the minter's
  TEP-89 answers fix the burner's and the router's QRECON wallets, and from then on the token can never change. The
  keeper then sends `Buyback{route, tonAmount, minOut}`:
  - route 0 (QRECON still on its curve): a launchpad `Buy` with no referrer. The QRECON stays in the burner's wallet,
    which nothing can transfer out, because the launchpad minter refuses plain burns before graduation. This also
    moves QRECON toward its own graduation.
  - route 1 (QRECON graduated): a STON.fi v2 swap through the router's pTON wallet, payload identical to
    `@ston-fi/sdk` 2.7 `RouterV2_1.createSwapBody` (test-checked), receiver and refund = the burner, 10-minute
    deadline. A swap STON.fi cannot fill is refunded to the burner.
  - Limits: 1–25 TON per buyback (bounds price impact and what a sandwich bot can take), `minOut` > 0 required, only
    from the budget above a 0.1 TON buffer. The keeper controls timing, size and slippage; once the token is fixed, never the destination.
    Which minter `SetBurnToken` names is the one trusted choice, and it is public (SECURITY #37).
- **The burn.** `BurnHeld{amount}` is permissionless: the caller pays the gas, the burner's wallet sends a TEP-74 burn
  and QRECON's total supply goes down. Before QRECON graduates the minter refuses it and the tokens stay put.
- **What it does not cover.** Tokens on the first mainnet factory keep paying the plain treasury wallet
  (`UQBNwH67…KyF3`); burning a share of that income is manual. A new factory deploy, QRECON's launch and
  `SetBurnToken` all need the founder's go; mainnet needs "MAINNET GO-LIVE APPROVED".
- **Risks accepted.** The keeper is trusted for timing and slippage (a bad `minOut` buys at a bad price, it cannot
  take funds). If the keeper wallet is lost, the budget stays in the burner (effectively burned TON). Revenue-funded
  buybacks can be read as an investment promise in some jurisdictions; the audit report asks for a lawyer's read
  before it is announced, and QRECON's metadata must not promise returns.
- Proof: `contracts/tests/burn.spec.ts` (14 sandbox tests) and steps 7–9 of `npm run rehearse:fork` (swap through the
  real mainnet router on a fork, then the burn), which must pass before the factory deploy.
