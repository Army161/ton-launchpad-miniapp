import type { ReactNode } from 'react';
import { raised as effectiveRaised } from './explore';
import type { TokenView } from './launchpadApi';

/** What a token card shows (components/TokenCard). Kept here, outside the JSX files, so plain-TS tests can use it. */
export type TokenCardData = {
  id: string;
  name: string;
  ticker: string;
  imageUrl?: string;
  /** One short line under the ticker, from real data: "On curve · 3 trades", "Graduated · STON.fi". */
  status: ReactNode;
  /** TON raised and the graduation target in nanoTON, launchpad tokens only. */
  raised?: bigint;
  target?: bigint;
  /** True when `raised` is only the graduation target (migration cleared the reserve): the real amount is at least it. */
  raisedAtLeast?: boolean;
  /** 0 to 100. */
  progress?: number;
  /** Shown instead of the progress line, e.g. a DEX price. */
  aside?: ReactNode;
};

function big(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}

/**
 * The one-line state under a launchpad token's ticker, from the contract's own fields. `migrated` is set when the
 * contract sends the STON.fi pool messages, before STON.fi accepts them (SECURITY.md #41), so it reads as "sent",
 * never as a verified open pool.
 */
export function tokenStatusLine(v: Pick<TokenView, 'graduated' | 'migrated' | 'tradeCount'>): string {
  if (v.graduated) return v.migrated ? 'Graduated · pool creation sent' : 'Graduated · pool pending';
  return `On curve · ${v.tradeCount} ${v.tradeCount === 1 ? 'trade' : 'trades'}`;
}

/**
 * A launchpad token as a card. Opening the STON.fi pool clears the curve's reserve, so a graduated token shows its
 * graduation target as a lower bound ("at least") and 100%, the way Explore sorts it.
 */
export function cardFromView(v: TokenView): TokenCardData {
  const target = big(v.graduationTarget);
  // One rule for the raised amount, shared with Explore's filter and sort.
  const raised = effectiveRaised(v);
  const raisedAtLeast = v.graduated && big(v.realTonRaised) < target;
  return {
    id: v.address,
    name: v.name || 'Unnamed',
    ticker: v.symbol,
    imageUrl: v.image || undefined,
    status: tokenStatusLine(v),
    raised,
    target,
    raisedAtLeast,
    progress: v.graduated ? 100 : Math.min(100, v.progressBps / 100),
  };
}
