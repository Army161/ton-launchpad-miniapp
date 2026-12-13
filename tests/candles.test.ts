import { describe, expect, it } from 'vitest';
import { barsFor, indicators } from '../src/lib/candles';
import { type TradeRow, priceAfter } from '../src/lib/tradeHistory';

const row = (at: number, ton: string): TradeRow => ({
  at,
  ton,
  realTonRaised: ton,
  tokens: '1000000000',
  supplyAfter: '1000000000',
  hash: '',
  lt: '',
  trader: '',
  isBuy: true,
  creatorFee: '0',
  platformFee: '0',
  referrerFee: '0',
  status: 'settled',
});

describe('indexed candles', () => {
  it('preserves event order, sums TON, skips gaps and splits at UTC boundaries', () => {
    const rows = [row(1, '1000000000'), row(1, '3000000000'), row(59, '2000000000'), row(180, '4000000000')];
    const bars = barsFor(rows, '1m', 'price');
    expect(bars.map((b) => b.time)).toEqual([0, 180]);
    expect(bars[0]).toMatchObject({
      open: priceAfter(rows[0]),
      low: priceAfter(rows[0]),
      high: priceAfter(rows[1]),
      close: priceAfter(rows[2]),
      volume: 6,
    });
    expect(barsFor(rows, '4h', 'mcap')[0].close).toBe(priceAfter(rows[3]) * 1e9);
    expect(barsFor([], '1D', 'price')).toEqual([]);
  });
  it('warms up RSI and moving averages and restarts VWAP at midnight', () => {
    const bars = Array.from({ length: 21 }, (_, i) => ({
      time: i * 4320,
      open: i,
      close: i,
      high: i,
      low: i,
      tokens: 1,
      volume: 1,
    }));
    const s = indicators(bars);
    expect(s.MA.map((x) => x.value)).toEqual([9.5, 10.5]);
    expect(s.EMA[1].value).toBeCloseTo(10.5);
    expect(s.RSI[0]).toEqual({ time: 14 * 4320, value: 100 });
    expect(s.VWAP[19].value).toBe(9.5);
    expect(s.VWAP[20].value).toBe(20);
  });
});
