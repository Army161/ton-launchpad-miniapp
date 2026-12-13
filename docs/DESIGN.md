# DESIGN.md — UI/UX Specification

> **Status:** Bandana Edition boards received 2026-12-13 and built on branch `claude/project-thread-luudyi` (in
> review). The pixel pass must not change contract or transaction behaviour.

## Reference launchpads

- **Pons** — Robinhood Chain: minimal create flow, bonding curve card, buy/sell sheets
- **Tolly** — Arc: terminal + launchpad hybrid
- **Blum Memepad** — TON Telegram-native, in-chat trading
- **TonPump** — low launch fee, simple cards

## Screens (current repo)

| Screen | Route | Status |
|--------|-------|--------|
| Discover (Home) | `/` | Built — Launchpad / Graduated, link to Explore |
| Explore | `/explore` | Built — search, filter, sort |
| Watchlist | `/watchlist` | Built — tokens and watched wallets on the device; alerts Planned |
| Creator Studio | `/launch` (`/create` redirects) | Built |
| Portfolio | `/portfolio` (`/my-tokens` redirects) | Built — wallet jettons via TonAPI, values only when known |
| Wallet Hub | `/wallet` | Built — balance, holdings, watched wallets; address book Planned |
| Token detail | `/token/:id` | Built — price chart (Price, Market cap; 1m–1h) and Activity feed from indexed trades (ADR-015) |
| Quick Trade | `/buy/:id`, `/sell/:id` | Built — presets, percent sells, fee reserve, live quotes |
| Trade Settings | `/settings/trading` | Built — on the device; price-impact alert Planned |
| Order Center | `/orders` | Built — pending, history; automation Planned |
| Your Setup | `/profile` | Built — Telegram profile, wallet, display; Telegram alerts Planned |

## Design tokens (locked)

- TON blue: `#30A1F5`
- Background: `#0B0E11`
- Surface: `#151a20`
- Positive: `#3DDC84` · Negative: `#FF5C72`

## TODO

- [ ] Import founder mockups when uploaded
- [ ] Pixel-diff each screen vs mockups
- [ ] Finalize Profile tab icon (interim user icon)
