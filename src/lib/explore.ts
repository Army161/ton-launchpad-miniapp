import { Address } from '@ton/core';
import type { TokenView } from './launchpadApi';

/** Which tokens the Explore page shows: every one, only those still on the bonding curve, or only graduated ones. */
export type ExploreStatus = 'all' | 'curve' | 'graduated';

/** How the Explore page orders its results. 'newest' keeps the API's order, which is newest launch first. */
export type ExploreSort = 'newest' | 'progress' | 'raised' | 'trades';

export type ExploreQuery = {
  text: string;
  status: ExploreStatus;
  sort: ExploreSort;
  /** Only tokens that raised at least this much, in nanoTON. A graduated token counts its graduation target. */
  minRaised?: bigint;
};

/** The address in `text` as a TON address, or null when it is not one. */
function asAddress(text: string): Address | null {
  try {
    return Address.parse(text);
  } catch {
    return null;
  }
}

/** True when `token` matches the search text: part of its name or ticker (a leading $ is ignored), or its address in any form. */
export function matchesSearch(token: TokenView, text: string): boolean {
  const q = text.trim();
  if (!q) return true;
  const address = asAddress(q);
  if (address) {
    const own = asAddress(token.address);
    return own != null && own.equals(address);
  }
  const needle = q.replace(/^\$/, '').toLowerCase();
  if (!needle) return true;
  return token.name.toLowerCase().includes(needle) || token.symbol.toLowerCase().includes(needle);
}

function matchesStatus(token: TokenView, status: ExploreStatus): boolean {
  if (status === 'curve') return !token.graduated;
  if (status === 'graduated') return token.graduated;
  return true;
}

function toBig(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}

/**
 * TON raised on the curve. Migration to STON.fi clears the contract's reserve, so a graduated token
 * counts as having raised at least its graduation target.
 */
export function raised(token: TokenView): bigint {
  const now = toBig(token.realTonRaised);
  if (!token.graduated) return now;
  const target = toBig(token.graduationTarget);
  return now > target ? now : target;
}

/** Progress to graduation; a graduated token stays at 100% after migration clears its reserve. */
function progress(token: TokenView): number {
  return token.graduated ? Math.max(token.progressBps, 10_000) : token.progressBps;
}

/** The tokens that match `query`, in its order. The input list is left as it is. */
export function exploreTokens(tokens: readonly TokenView[], query: ExploreQuery): TokenView[] {
  const min = query.minRaised ?? 0n;
  const found = tokens.filter(
    (t) => matchesStatus(t, query.status) && matchesSearch(t, query.text) && (min === 0n || raised(t) >= min),
  );
  // Array.prototype.sort is stable, so ties keep the API's newest-first order.
  if (query.sort === 'progress') found.sort((a, b) => progress(b) - progress(a));
  else if (query.sort === 'trades') found.sort((a, b) => b.tradeCount - a.tradeCount);
  else if (query.sort === 'raised') {
    found.sort((a, b) => {
      const ra = raised(a);
      const rb = raised(b);
      return ra === rb ? 0 : ra > rb ? -1 : 1;
    });
  }
  return found;
}
