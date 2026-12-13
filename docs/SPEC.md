# SPEC.md — what V1 is

A requirement is met only when `docs/VERIFICATION.md` shows evidence for it.

## Core flow

Telegram → Mini App → TON Connect → Create jetton → Bonding curve → Buy/Sell → Fee distribution → Graduation → STON.fi.

## Economics (locked for V1)

| Parameter | Value | Where enforced |
|---|---|---|
| Supply | 1,000,000,000 tokens, 9 decimals | `contracts/contracts/messages.tact` |
| Launch fee | 0.05 TON to the platform treasury | LaunchpadJetton setup |
| Trade fee | 2.00% of the TON side of every buy and sell | `tradeFee()` |
| Creator share | 60% of the trade fee | `creatorShare()` |
| Platform share | 40% of the trade fee (remainder after creator share); 20% on a referred buy | LaunchpadJetton |
| Referrer share | 20% of the fee on a buy that names a referrer, taken from the platform share. Not paid on sells, on self-referral, or when the cut is below 0.0005 TON (kept by the platform) | `referrerShare()`, ADR-008 |
| Curve | constant product on virtual reserves: 30 TON / 1B tokens | LaunchpadJetton |
| Graduation | when net TON raised ≥ 1,500 TON | LaunchpadJetton |
| Initial creator buy | 0 or 0.01–100 TON | LaunchpadFactory |
| Minimum trade | 0.01 TON | LaunchpadJetton |

Rounding favours the pool: the fee rounds up (to the nanoton), tokens and TON paid out round down. This can only move
fractions of a nanoton and is recorded in ADR-004.

## Telegram

- The app opens as a Telegram Mini App.
- `initData` is verified server-side (HMAC per Telegram's spec, constant-time compare, max age 24 h, no future dates).
- Invalid or tampered `initData` cannot create a session.
- Valid sessions are HS256 JWTs signed with `JWT_SECRET`, 24 h lifetime, stateless.

## Wallet

- TON Connect loads, supported wallets connect and the session restores.
- The Telegram return URL (`VITE_TWA_RETURN_URL`) brings the user back after signing.
- Transactions are pinned to the configured network.
- No private key or mnemonic ever enters the front end.

## Token creation

A creator can connect a wallet, enter metadata (name ≤ 32, ticker 2–10 A–Z/0–9, description ≤ 200, https image,
optional project links: website, X and Telegram only, each https and, for X and Telegram, on that platform's own
site, ADR-013), send one real transaction to the factory, see it confirmed, and land on the token page.
Metadata is stored on-chain (TEP-64). No demo path may masquerade as a real transaction.

## Trading

Users can get a quote from live reserves, buy, sell, see pending/confirmed/failed state and errors. Both directions
carry a slippage limit enforced on-chain: 1% by default, or the value the user picks in the trade settings (0.1% to
50%), sent as the trade's minimum out; a failed limit refunds the buyer or returns the seller's tokens.
A sell is a burn from the seller's own jetton wallet; the curve pays TON for it.

## Graduation

- Proven by deterministic sandbox tests (below / at / above target, exactly once, curve closed afterwards).
- After graduation anyone can trigger `Migrate`, which seeds a STON.fi v2 pool with the reserve and the remaining
  supply straight from the token contract and locks the LP at the zero address (ADR-009). The liquidity manager only
  receives liquidity if STON.fi refunds the provision.
- The founder is not required to spend 1,500 TON on mainnet to test it.

## Screens and honest data (Bandana Edition, 2026-12-13)

- Bottom bar: Discover, Watchlist, Launch, Portfolio, Profile (the Wallet hub opens from Profile). Also Explore, Token, Quick Trade (buy and sell), Trade
  Settings, Order Center and Your Setup.
- Watchlist, watched wallets, trade settings and display preferences are kept on the device only.
- Missing data is never shown as zero: an unknown balance, value or total reads "—".
- Features that do not work yet are labelled "Planned" and never pretend to run: alerts, quiet hours, watch rooms,
  price-impact alert, address book, Recover initial, limit orders, take profit, stop loss, recurring buys.
- The Token Terminal's price chart and Activity feed (2026-12-13, ADR-015) show only real curve trades, read from
  the minter's TradeEvents and settled by trace. Price tab: the curve price after each trade, (30 TON + real TON
  raised) / (1B tokens − supply). Market cap tab: that price × 1B tokens. Windows 1m, 5m, 15m and 1h end now; the
  price at the window's start is carried in from the last earlier trade (or the launch price). When older trades were
  cut from the answer (`truncated`), the line starts at the oldest trade sent, since the price before it is unknown. Activity lists each
  trade newest first: side, TON, tokens, trader and time, with a Tonviewer link; a pending trade says so and a
  failed one (its mint or payout bounced) is marked Failed. The chart still plots it, because the minter's curve
  state moved and a bounced mint is not rolled back (SECURITY #45), so the chart always matches the headline price. While older trades are still being read the page says
  so instead of showing a partial history as complete. Graduated tokens show the curve history up to graduation.

## External feeds

STON.fi, DexScreener, CoinGecko and TonAPI calls fail safe: a network error shows an empty state or "—", never a crash
and never invented data.

## Out of scope for V1

Cashback pool, LP milestone unlocks, anti-MEV, multisig treasury, custom domain (see `docs/PLAN.md`).
