import { Address } from '@ton/core';
import { formatUnits, spotPriceTon } from './contracts';
import type { TokenView } from './launchpadApi';
import type { JettonBalance } from './tonapi';

export type Holding = {
  /** Jetton master address in the form the app's routes use (the launchpad's own form when it knows the token). */
  id: string;
  name: string;
  symbol: string;
  image?: string;
  /** Balance already formatted for display. */
  amount: string;
  /** Value in TON at the bonding curve's spot price, or null when the token has no curve price here. */
  valueTon: number | null;
  /** The launchpad's record of the token, when it is one of ours. */
  launchpad: TokenView | null;
  /** The connected wallet created this token. */
  createdByYou: boolean;
};

function raw(address: string): string | null {
  try {
    return Address.parse(address).toRawString();
  } catch {
    return null;
  }
}

function big(value: string): bigint | null {
  try {
    return BigInt(value);
  } catch {
    return null;
  }
}

/**
 * The wallet's jettons with launchpad details joined in. Only a token still on its bonding curve gets a value: after
 * graduation its price lives in the STON.fi pool, which this app does not read, so it stays unpriced rather than
 * showing a stale curve price. Zero balances are dropped.
 */
export function buildHoldings(jettons: readonly JettonBalance[], tokens: readonly TokenView[], wallet: string | null): Holding[] {
  const byRaw = new Map<string, TokenView>();
  for (const t of tokens) {
    const r = raw(t.address);
    if (r) byRaw.set(r, t);
  }
  const me = wallet ? raw(wallet) : null;
  const out: Holding[] = [];
  for (const j of jettons) {
    const balance = big(j.balance);
    if (balance === null || balance <= 0n) continue;
    const r = raw(j.address);
    const lp = r ? byRaw.get(r) ?? null : null;
    let valueTon: number | null = null;
    if (lp && !lp.graduated) {
      const vt = big(lp.virtualTon);
      const vk = big(lp.virtualTokens);
      if (vt !== null && vk !== null && vk > 0n) {
        // spotPriceTon is nanoTON per base unit of the token; times the balance in base units, in TON.
        valueTon = (Number(balance) * spotPriceTon({ virtualTon: vt, virtualTokens: vk })) / 1e9;
      }
    }
    out.push({
      id: lp ? lp.address : j.address,
      name: lp?.name || j.name,
      symbol: lp?.symbol || j.symbol,
      image: lp?.image || j.image || undefined,
      amount: formatUnits(balance, j.decimals, 2),
      valueTon,
      launchpad: lp,
      createdByYou: !!(lp && me && raw(lp.creator) === me),
    });
  }
  return out;
}

/**
 * Launchpad tokens the wallet created that are not among its holdings (launched without a first buy, or sold out), so
 * a creator can still find every launch. Newest list order is kept.
 */
export function launchedNotHeld(tokens: readonly TokenView[], holdings: readonly Holding[], wallet: string | null): TokenView[] {
  const me = wallet ? raw(wallet) : null;
  if (!me) return [];
  const held = new Set(holdings.map((h) => raw(h.id)).filter((r): r is string => r !== null));
  return tokens.filter((t) => raw(t.creator) === me && !held.has(raw(t.address) ?? ''));
}

export type PortfolioTotal = { valueTon: number | null; knownTon: number; unpriced: number } | null;

/**
 * TON balance plus every priced holding. Null (shown as a dash) when the TON balance or the token list is unknown.
 * `valueTon` is also null while any holding has no price: a partial sum is never passed off as the total, and the
 * priced part is kept apart as `knownTon`.
 */
export function portfolioTotal(tonBalance: bigint | null, holdings: readonly Holding[] | null): PortfolioTotal {
  if (tonBalance === null || holdings === null) return null;
  let known = Number(tonBalance) / 1e9;
  let unpriced = 0;
  for (const h of holdings) {
    if (h.valueTon === null) unpriced += 1;
    else known += h.valueTon;
  }
  return { valueTon: unpriced ? null : known, knownTon: known, unpriced };
}

/** A TON figure for display: up to 4 decimals for small values, 2 above 1, thousands separated. */
export function formatTonValue(v: number): string {
  const digits = v >= 1 ? 2 : 4;
  return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
}
