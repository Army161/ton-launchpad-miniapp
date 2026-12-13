import {
  priceAfter,
  RANGE_SECONDS,
  TOTAL_SUPPLY_TOKENS,
  type Metric,
  type Range,
  type TradeRow,
} from './tradeHistory';

export type Bar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  tokens: number;
};

// As in the indexer, the price is the curve spot after each event. Never synthesize quiet intervals.
export function barsFor(rows: TradeRow[], range: Range, metric: Metric): Bar[] {
  const step = RANGE_SECONDS[range];
  const bars: Bar[] = [];
  for (const row of rows) {
    const time = Math.floor(row.at / step) * step;
    const close = priceAfter(row) * (metric === 'mcap' ? TOTAL_SUPPLY_TOKENS : 1);
    const volume = Number(row.ton) / 1e9;
    const tokens = Number(row.tokens) / 1e9;
    if (!(
      close > 0 &&
      Number.isFinite(close) &&
      Number.isFinite(time) &&
      Number.isFinite(volume) &&
      Number.isFinite(tokens)
    ))
      continue;
    const last = bars.at(-1);
    if (last && last.time === time) {
      last.high = Math.max(last.high, close);
      last.low = Math.min(last.low, close);
      last.close = close;
      last.volume += volume;
      last.tokens += tokens;
    } else bars.push({ time, open: close, high: close, low: close, close, volume, tokens });
  }
  return bars;
}

export const studies = ['MA', 'EMA', 'VWAP', 'RSI'] as const;
export type Study = (typeof studies)[number];

// MA/EMA use 20 closes, RSI uses Wilder smoothing. VWAP is UTC-session HLC3 weighted by token volume.
export function indicators(bars: Bar[]) {
  const result: Record<Study, { time: number; value: number }[]> = { MA: [], EMA: [], VWAP: [], RSI: [] };
  let sum = 0,
    ema = 0,
    gain = 0,
    loss = 0,
    weighted = 0,
    weight = 0;
  bars.forEach(({ time, high, low, close, tokens }, i) => {
    sum += close - (bars[i - 20]?.close ?? 0);
    if (i >= 19) {
      ema = i === 19 ? sum / 20 : ema + ((close - ema) * 2) / 21;
      result.MA.push({ time, value: sum / 20 });
      result.EMA.push({ time, value: ema });
    }
    if (!i || Math.floor(time / 86400) !== Math.floor(bars[i - 1].time / 86400)) {
      weighted = weight = 0;
    }
    weighted += ((high + low + close) / 3) * tokens;
    weight += tokens;
    if (weight) result.VWAP.push({ time, value: weighted / weight });
    if (!i) return;
    const delta = close - bars[i - 1].close;
    const decay = i <= 14 ? 1 : 13 / 14;
    gain = gain * decay + Math.max(0, delta) / 14;
    loss = loss * decay + Math.max(0, -delta) / 14;
    if (i >= 14) result.RSI.push({ time, value: gain + loss ? (100 * gain) / (gain + loss) : 50 });
  });
  return result;
}
