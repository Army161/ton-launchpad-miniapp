/**
 * Turns the indexed trades from /api/trades into what the Token Terminal draws: the curve price (or market cap) over
 * time, sampled per range bucket, and the rows of the Activity feed. Every value comes from the minter's own TradeEvent
 * (its TON reserve after the trade) and the supply the trades add up to; nothing is estimated (ADR-015).
 */
import { VIRTUAL_TON, VIRTUAL_TOKENS } from './contracts';

/** One indexed trade as /api/trades sends it (api/_lib/trades.ts TradeView). Amounts are nano strings. */
export type TradeRow = {
  hash: string;
  lt: string;
  /** Unix seconds. */
  at: number;
  trader: string;
  isBuy: boolean;
  /** TON paid for a buy; TON taken from the curve before fees for a sell. */
  ton: string;
  tokens: string;
  creatorFee: string;
  platformFee: string;
  referrerFee: string;
  /** The curve's real TON after the trade. */
  realTonRaised: string;
  /** settled: the tokens or TON reached the trader; pending: still on its way; failed: it bounced. */
  status: 'settled' | 'pending' | 'failed';
  /** Supply the curve had sold after this trade. */
  supplyAfter: string;
};

export type TradeHistory = {
  /** Ascending by logical time. */
  trades: TradeRow[];
  /** When the token was launched (unix seconds); null if that transaction has not been read yet. */
  launchedAt: number | null;
  /** The minter's own trade count. */
  tradeCount: number;
  /** False while the API has not read every trade the minter counts yet. */
  complete: boolean;
  /** True when older trades were left out of the answer (only the newest are sent). */
  truncated: boolean;
};

/**
 * The trade count of a complete history that counts more trades than the token the page shows, or null. A non-null
 * answer means the token (its price, its reserves) is older than the trades: look it up again. A history still
 * catching up never counts as newer, so it cannot replace a token read after it.
 */
export function newerTradeCount(history: TradeHistory, tokenTradeCount: number | null | undefined): number | null {
  if (!history.complete || tokenTradeCount == null) return null;
  return history.tradeCount > tokenTradeCount ? history.tradeCount : null;
}

export type Range = '1m' | '5m' | '15m' | '1h' | '4h' | '1D';
export const RANGES: readonly Range[] = ['1m', '5m', '15m', '1h', '4h', '1D'];
export const RANGE_SECONDS: Record<Range, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1D': 86400 };
/** The chart shows at most this many buckets, so a range is also a zoom: 1m covers 2 hours, 1h covers 5 days. */
export const MAX_BUCKETS = 120;

/** Total supply every launchpad token has, in whole tokens: market cap is price times this. */
export const TOTAL_SUPPLY_TOKENS = 1e9;

/** The curve's price at launch, before any trade: 30 TON virtual against 1B tokens. */
export const LAUNCH_PRICE_TON = Number(VIRTUAL_TON) / Number(VIRTUAL_TOKENS);

/**
 * The curve's spot price right after `t`, in TON per token: (30 TON + real TON) / (1B tokens - sold supply). Every
 * trade counts, a bounced one too, because the minter's reserves moved when it emitted the event either way.
 */
export function priceAfter(t: Pick<TradeRow, 'realTonRaised' | 'supplyAfter'>): number {
  const virtualTokens = VIRTUAL_TOKENS - BigInt(t.supplyAfter);
  if (virtualTokens <= 0n) return 0;
  return Number(VIRTUAL_TON + BigInt(t.realTonRaised)) / Number(virtualTokens);
}

export type Metric = 'price' | 'mcap';

/** One point of the line: the value at time `t` (unix seconds) and the bucket it closes. */
export type ChartPoint = {
  t: number;
  value: number;
  /** The bucket this point closes, [from, to); null for the opening point. */
  bucket: { from: number; to: number } | null;
  /** Trades inside that bucket. */
  trades: number;
};

/**
 * The line for one range: an opening point at the start of the window, then one point per bucket at the bucket's end
 * (or now, for the bucket still running) carrying the price after the last trade before it. A step drawn "after" each
 * point never shows a price before it happened. Empty when the launch time is unknown and there are no trades.
 *
 * When the API left older trades out (`truncated`), the price before the oldest one it sent is unknown, so the line
 * starts at that trade with the price after it instead of inventing a flat launch-price stretch before it.
 */
export function chartPoints(
  history: Pick<TradeHistory, 'trades' | 'launchedAt'> & { truncated?: boolean },
  range: Range,
  metric: Metric,
  now: number,
): ChartPoint[] {
  const { trades } = history;
  const cut = history.truncated === true && trades.length > 0;
  // A cut history opens at its oldest trade's price. If that trade is still ahead of this device's clock, there is
  // nothing to draw yet: opening on it would put a future price at `now`.
  if (cut && trades[0].at > now) return [];
  const start = cut ? trades[0].at : (history.launchedAt ?? trades[0]?.at);
  if (start == null) return [];
  const step = RANGE_SECONDS[range];
  const lastBucket = Math.floor(now / step) * step;
  const firstBucket = Math.max(Math.floor(start / step) * step, lastBucket - (MAX_BUCKETS - 1) * step);
  const scale = metric === 'mcap' ? TOTAL_SUPPLY_TOKENS : 1;

  // The price going into the window: after the last trade before it, or the launch price (after the oldest trade
  // sent, when older ones were cut).
  let i = 0;
  let price = cut ? priceAfter(trades[0]) : LAUNCH_PRICE_TON;
  while (i < trades.length && trades[i].at < firstBucket) price = priceAfter(trades[i++]);

  const points: ChartPoint[] = [{ t: Math.max(firstBucket, Math.min(start, now)), value: price * scale, bucket: null, trades: 0 }];
  for (let from = firstBucket; from <= lastBucket; from += step) {
    const to = from + step;
    let count = 0;
    // A trade stamped after `now` (this device's clock runs behind the chain's) waits for a later redraw rather than
    // landing in the newest bucket ahead of its time.
    while (i < trades.length && trades[i].at < to && trades[i].at <= now) {
      price = priceAfter(trades[i++]);
      count++;
    }
    points.push({ t: Math.min(to, now), value: price * scale, bucket: { from, to }, trades: count });
  }
  return points;
}

/**
 * Evenly spaced times across [t0, t1], rounded to whole minutes. Ticks that rounding pushes outside the span, or onto
 * a minute another tick already has, are dropped, so a short span gets fewer ticks. A span with no whole minute in it
 * gets one tick at its middle, to the second, so the axis is never left without a time.
 */
export function timeTicks(t0: number, t1: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = Math.round((t0 + ((t1 - t0) * (i + 0.5)) / count) / 60) * 60;
    if (t >= t0 && t <= t1 && !out.includes(t)) out.push(t);
  }
  if (out.length === 0 && count > 0 && t1 >= t0) out.push(Math.round((t0 + t1) / 2));
  return out;
}

/** Round axis ticks covering [min, max]; for a flat line, a small band around its value. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!(Number.isFinite(min) && Number.isFinite(max))) return [];
  if (max < min) [min, max] = [max, min];
  if (max === min) {
    const pad = Math.abs(min) * 0.05 || 1e-12;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const lo = Math.floor(min / unit) * unit;
  const hi = Math.ceil(max / unit) * unit;
  const ticks: number[] = [];
  // Rounded to the unit's precision so 0.1 + 0.2 style drift never prints.
  const digits = Math.max(0, -Math.floor(Math.log10(unit)) + 2);
  for (let v = lo; v <= hi + unit / 2; v += unit) ticks.push(Number(v.toFixed(Math.min(digits, 20))));
  return ticks;
}

/** A value on the chart's axis or readout: short scientific form for tiny prices, compact for big caps. */
export function formatAxisValue(v: number, digits = 3): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a < 0.001) return v.toExponential(digits - 1);
  if (a < 1000) return Number(v.toPrecision(digits)).toString();
  if (a < 1e6) return `${Number((v / 1e3).toPrecision(digits))}K`;
  return `${Number((v / 1e6).toPrecision(digits))}M`;
}

/**
 * Labels for a set of ticks, with just enough precision that no two read the same: tiny curve prices often differ
 * only in the fourth significant digit.
 */
export function tickLabels(ticks: number[]): string[] {
  for (let digits = 3; digits <= 8; digits++) {
    const labels = ticks.map((v) => formatAxisValue(v, digits));
    if (new Set(labels).size === labels.length) return labels;
  }
  return ticks.map((v) => formatAxisValue(v, 8));
}

/** Nano amount to a short number: 0.1, 1,234.5, 3.27M. */
export function formatNano(nano: string, maxFraction = 4): string {
  const v = Number(BigInt(nano)) / 1e9;
  if (v >= 1e6) return `${Number((v / 1e6).toPrecision(3))}M`;
  if (v >= 1e4) return Math.round(v).toLocaleString('en-US');
  const smallest = 10 ** -maxFraction;
  if (v > 0 && v < smallest) return `<${smallest.toFixed(maxFraction)}`; // a real amount never reads as 0
  return v.toLocaleString('en-US', { maximumFractionDigits: maxFraction });
}

/** "just now", "5 min ago", "3 h ago", then the date. */
export function timeAgo(at: number, now: number): string {
  const s = Math.max(0, now - at);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(at * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Tonviewer page of a transaction; the API sends its hash in base64, Tonviewer takes hex. */
export function txExplorerUrl(hashBase64: string, network: 'mainnet' | 'testnet'): string {
  const bin = atob(hashBase64.replace(/-/g, '+').replace(/_/g, '/'));
  let hex = '';
  for (let k = 0; k < bin.length; k++) hex += bin.charCodeAt(k).toString(16).padStart(2, '0');
  return `https://${network === 'testnet' ? 'testnet.' : ''}tonviewer.com/transaction/${hex}`;
}
