import { toNano } from '@ton/core';
import { DEFAULT_SLIPPAGE_BPS, MIN_TRADE, SELL_VALUE } from './contracts';
import { localStore } from './localStore';

/**
 * Trade preferences (Bandana Edition "Trade Settings"), kept on this device. They change only what the app fills in
 * and how it asks: every trade is still reviewed and signed in the wallet.
 */
export type TradeSettings = {
  /** TON amounts for the Quick Buy preset chips, as decimal strings. */
  buyPresets: string[];
  /** Percent-of-balance chips for Quick Sell. */
  sellPercents: number[];
  buySlippageBps: number;
  sellSlippageBps: number;
  /** TON kept back from "% of balance" buys: 'auto' keeps enough for one sell later, or a fixed decimal amount. */
  gasReserve: 'auto' | string;
  /** Show the order summary before the wallet opens. */
  quickReview: boolean;
  /** Ask once more before a buy above `largeTradeTon`. */
  confirmLarge: boolean;
  largeTradeTon: string;
};

export const TRADE_SETTINGS_KEY = 'lp_trade_settings_v1';
export const MIN_SLIPPAGE_BPS = 10;
export const MAX_SLIPPAGE_BPS = 5000;
export const SLIPPAGE_CHOICES = [50, 100, 300, 500];
export const MAX_PRESETS = 4;
/** What "Automatic" keeps back: the TON one sell needs, so a buyer can always sell what they bought. */
export const AUTO_RESERVE = SELL_VALUE;

export const DEFAULT_TRADE_SETTINGS: TradeSettings = {
  buyPresets: ['0.5', '1', '2', '5'],
  sellPercents: [10, 25, 50, 75, 100],
  buySlippageBps: Number(DEFAULT_SLIPPAGE_BPS),
  sellSlippageBps: Number(DEFAULT_SLIPPAGE_BPS),
  gasReserve: 'auto',
  quickReview: true,
  confirmLarge: true,
  largeTradeTon: '50',
};

/** A decimal TON amount the app accepts as a preset or reserve, or null. */
export function tonText(v: unknown, min = MIN_TRADE): string | null {
  if (typeof v !== 'string' || !/^\d{1,6}(\.\d{1,9})?$/.test(v.trim())) return null;
  try {
    return toNano(v.trim()) >= min ? v.trim() : null;
  } catch {
    return null;
  }
}

export function clampSlippage(bps: unknown): number | null {
  if (typeof bps !== 'number' || !Number.isInteger(bps)) return null;
  return Math.min(MAX_SLIPPAGE_BPS, Math.max(MIN_SLIPPAGE_BPS, bps));
}

/** Reads stored settings field by field: anything missing or malformed takes its default. */
export function parseTradeSettings(raw: unknown): TradeSettings {
  const d = DEFAULT_TRADE_SETTINGS;
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const presets = Array.isArray(r.buyPresets) ? r.buyPresets.map((p) => tonText(p)).filter((p): p is string => p !== null) : [];
  const percents = Array.isArray(r.sellPercents)
    ? r.sellPercents.filter((p): p is number => typeof p === 'number' && Number.isInteger(p) && p >= 1 && p <= 100)
    : [];
  const reserve = r.gasReserve === 'auto' ? 'auto' : tonText(r.gasReserve, 0n);
  return {
    buyPresets: presets.length ? presets.slice(0, MAX_PRESETS) : d.buyPresets,
    sellPercents: percents.length ? [...new Set(percents)].sort((a, b) => a - b).slice(0, 5) : d.sellPercents,
    buySlippageBps: clampSlippage(r.buySlippageBps) ?? d.buySlippageBps,
    sellSlippageBps: clampSlippage(r.sellSlippageBps) ?? d.sellSlippageBps,
    gasReserve: reserve ?? d.gasReserve,
    quickReview: typeof r.quickReview === 'boolean' ? r.quickReview : d.quickReview,
    confirmLarge: typeof r.confirmLarge === 'boolean' ? r.confirmLarge : d.confirmLarge,
    largeTradeTon: tonText(r.largeTradeTon) ?? d.largeTradeTon,
  };
}

export const tradeSettings = localStore<TradeSettings>(TRADE_SETTINGS_KEY, DEFAULT_TRADE_SETTINGS, parseTradeSettings);

export function saveTradeSettings(next: TradeSettings): boolean {
  return tradeSettings.write(parseTradeSettings(next));
}

export function resetTradeSettings(): boolean {
  return tradeSettings.write(DEFAULT_TRADE_SETTINGS);
}

/** The nano TON a buy by percentage keeps back. */
export function reserveNano(s: Pick<TradeSettings, 'gasReserve'>): bigint {
  return s.gasReserve === 'auto' ? AUTO_RESERVE : toNano(s.gasReserve);
}

export function formatSlippage(bps: number): string {
  const pct = bps / 100;
  // Up to two decimals, so 1.25% is not shown as 1.3%; trailing zeros dropped (0.5%, 1%).
  return `${Number(pct.toFixed(2))}%`;
}

/** App-wide display preferences shown on Your Setup. */
export type DisplayPrefs = { reduceMotion: boolean };
export const DISPLAY_PREFS_KEY = 'lp_display_prefs_v1';
export const displayPrefs = localStore<DisplayPrefs>(DISPLAY_PREFS_KEY, { reduceMotion: false }, (raw) => ({
  reduceMotion: typeof raw === 'object' && raw !== null && (raw as Record<string, unknown>).reduceMotion === true,
}));
