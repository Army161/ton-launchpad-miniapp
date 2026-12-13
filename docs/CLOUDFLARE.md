# CLOUDFLARE.md — custom domain (tonlaunchpad.app)

Live setup since 2026-12-13. The domain is registered at Cloudflare Registrar and its DNS is on Cloudflare. The app
stays on Vercel; Cloudflare only answers DNS.

| Host | Role |
|---|---|
| `tonlaunchpad.app` | primary production domain (Vercel project `prj_YMECjaisM43LkY7KKtDRfqKgAozS`) |
| `www.tonlaunchpad.app` | 308 redirect to `tonlaunchpad.app` (set on the Vercel domain) |
| `ton-launchpad-miniapp.vercel.app` | kept as an alias of the same deployment. Do not remove it: older links and wallets that cached the old manifest still use it |

## DNS records (Cloudflare → tonlaunchpad.app → DNS → Records)

| Type | Name | Content | Proxy |
|---|---|---|---|
| A | `@` | `216.198.79.1` | **DNS only (grey cloud)** |
| CNAME | `www` | `d5f321b13d575755.vercel-dns-017.com` | **DNS only (grey cloud)** |

Values are the ones Vercel recommended for this project on 2026-12-13 (Vercel → Project → Settings → Domains, or the
`getDomainConfig` API). Keep the records grey. With the orange cloud, Cloudflare terminates TLS itself, Vercel's
certificate issuance and its edge are bypassed, and "Under Attack"/bot checks can break TON Connect's manifest fetch.

## App configuration

- `public/tonconnect-manifest.json`: `url`, `iconUrl`, `termsOfUseUrl`, `privacyPolicyUrl` on `https://tonlaunchpad.app`.
- `VITE_MANIFEST_URL` (Production): `https://tonlaunchpad.app/tonconnect-manifest.json`. Without it the app uses
  `<current origin>/tonconnect-manifest.json`, which also works on both hosts.
- The API needs no change: it is same-origin, Telegram auth checks the signed `initData` and not the page origin, and
  token metadata stores image URLs on Vercel Blob, not on the app's domain.
- `VITE_TWA_RETURN_URL` stays the `t.me` link of the bot.
- `scripts/launch-production.sh` copies `VITE_MANIFEST_URL` from your local `.env.production` into Vercel with
  `--force`. Set `VITE_MANIFEST_URL=https://tonlaunchpad.app/tonconnect-manifest.json` in that file before you run the
  script again, or it puts the old `vercel.app` value back.

## Order of the switch

1. Add the domains in Vercel (done 2026-12-13).
2. Add the DNS records above, grey cloud.
3. Wait until `https://tonlaunchpad.app/api/health` answers `ok` with a valid certificate.
4. Merge the manifest change and set `VITE_MANIFEST_URL`, then deploy production.
5. BotFather: `/mybots` → @TONLaunchpad_Bot → Bot Settings → Configure Mini App → URL `https://tonlaunchpad.app`,
   and the menu button to the same URL. Only after step 3 and 4 pass.

## Optional hardening

- DNSSEC in Cloudflare (DNS → Settings). Safe with Vercel; enable it after the records resolve.
