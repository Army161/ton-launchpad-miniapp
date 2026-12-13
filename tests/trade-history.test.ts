import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTrades } from '../src/lib/launchpadApi';
import {
  LAUNCH_PRICE_TON,
  MAX_BUCKETS,
  chartPoints,
  formatNano,
  newerTradeCount,
  niceTicks,
  priceAfter,
  tickLabels,
  timeAgo,
  timeTicks,
  txExplorerUrl,
  type TradeHistory,
  type TradeRow,
} from '../src/lib/tradeHistory';

/** A trade row with only what the chart reads; the rest is filler. */
function row(at: number, realTonRaised: string, supplyAfter: string, isBuy = true): TradeRow {
  return {
    hash: 'AAAA',
    lt: String(at),
    at,
    trader: 'EQ…',
    isBuy,
    ton: '0',
    tokens: '0',
    creatorFee: '0',
    platformFee: '0',
    referrerFee: '0',
    realTonRaised,
    status: 'settled',
    supplyAfter,
  };
}

// TEST1 on mainnet (tests/fixtures/mainnetTrades.ts): launched at 1795126821, a 0.1 TON buy at 1795126982 left
// 0.098 TON in the curve and 3256030301016678 nano-tokens sold.
const LAUNCH = 1795126821;
const BUY_AT = 1795126982;
const BUY = row(BUY_AT, '98000000', '3256030301016678');

describe('priceAfter', () => {
  it('is the launch price with nothing sold', () => {
    expect(priceAfter({ realTonRaised: '0', supplyAfter: '0' })).toBe(LAUNCH_PRICE_TON);
    expect(LAUNCH_PRICE_TON).toBeCloseTo(3e-8, 20);
  });

  it('matches the curve after the real TEST1 buy', () => {
    const p = priceAfter(BUY);
    expect(p).toBeCloseTo(30.098e9 / (1e18 - 3256030301016678), 20);
    expect(p).toBeGreaterThan(LAUNCH_PRICE_TON);
    // x*y=k holds: price after is (30 + raised)^2 / k within rounding.
    expect(p).toBeCloseTo((30.098e9 * 30.098e9) / 3e28, 15);
  });

  it('returns 0 instead of dividing by an empty curve', () => {
    expect(priceAfter({ realTonRaised: '1', supplyAfter: (10n ** 18n).toString() })).toBe(0);
  });
});

describe('chartPoints', () => {
  const history = { trades: [BUY], launchedAt: LAUNCH };

  it('opens at the launch price and steps up only after the buy', () => {
    const now = BUY_AT + 600;
    const points = chartPoints(history, '1m', 'price', now);
    expect(points[0]).toMatchObject({ t: LAUNCH, value: LAUNCH_PRICE_TON, bucket: null, trades: 0 });
    const withBuy = points.find((p) => p.trades === 1);
    expect(withBuy?.bucket?.from).toBeLessThanOrEqual(BUY_AT);
    expect(withBuy?.bucket?.to).toBeGreaterThan(BUY_AT);
    for (const p of points) {
      expect(p.value).toBe(p.t <= BUY_AT ? LAUNCH_PRICE_TON : priceAfter(BUY));
    }
    expect(points.at(-1)?.t).toBe(now);
  });

  it('caps the window at MAX_BUCKETS and carries in the price from before it', () => {
    const now = BUY_AT + 7 * 86400;
    const points = chartPoints(history, '1m', 'price', now);
    expect(points).toHaveLength(MAX_BUCKETS + 1);
    expect(points[0].value).toBe(priceAfter(BUY));
    expect(points.every((p) => p.trades === 0)).toBe(true);
  });

  it('leaves out a trade stamped after now when this clock runs behind the chain', () => {
    const minute = Math.floor(BUY_AT / 60) * 60;
    const ahead = { trades: [{ ...BUY, at: minute + 30 }], launchedAt: minute - 600 };
    const points = chartPoints(ahead, '1m', 'price', minute + 10);
    expect(points.every((p) => p.trades === 0 && p.value === LAUNCH_PRICE_TON)).toBe(true);
    // Once the clock passes the trade it is drawn.
    expect(chartPoints(ahead, '1m', 'price', minute + 40).at(-1)).toMatchObject({ trades: 1, value: priceAfter(BUY) });
  });

  it('scales market cap by the 1B supply', () => {
    const now = BUY_AT + 600;
    const price = chartPoints(history, '5m', 'price', now);
    const mcap = chartPoints(history, '5m', 'mcap', now);
    expect(mcap.map((p) => p.value)).toEqual(price.map((p) => p.value * 1e9));
  });

  it('draws nothing when neither the launch nor a trade is known', () => {
    expect(chartPoints({ trades: [], launchedAt: null }, '1h', 'price', LAUNCH)).toEqual([]);
  });

  it('starts at the oldest trade sent, not the launch price, when older trades were cut', () => {
    const now = BUY_AT + 3600;
    const points = chartPoints({ trades: [BUY], launchedAt: LAUNCH, truncated: true }, '1h', 'price', now);
    expect(points[0]).toMatchObject({ t: BUY_AT, value: priceAfter(BUY), bucket: null });
    expect(points.some((p) => p.value === LAUNCH_PRICE_TON)).toBe(false);
  });

  it('draws nothing for a cut history until its oldest trade is at or before now', () => {
    const cutHistory = { trades: [BUY], launchedAt: LAUNCH, truncated: true };
    // This clock runs behind the chain: the oldest trade sent is still in the future.
    expect(chartPoints(cutHistory, '1m', 'price', BUY_AT - 10)).toEqual([]);
    expect(chartPoints(cutHistory, '1h', 'price', BUY_AT - 1)).toEqual([]);
    // Once the clock reaches it, the chart opens on it.
    expect(chartPoints(cutHistory, '1m', 'price', BUY_AT)[0]).toMatchObject({ t: BUY_AT, value: priceAfter(BUY) });
  });

  it('draws a flat launch line for a token with no trades', () => {
    const points = chartPoints({ trades: [], launchedAt: LAUNCH }, '15m', 'price', LAUNCH + 3600);
    expect(points.every((p) => p.value === LAUNCH_PRICE_TON)).toBe(true);
  });
});

describe('axis', () => {
  it('niceTicks covers the range with round steps', () => {
    const ticks = niceTicks(3e-8, 3.0196e-8);
    expect(ticks[0]).toBeLessThanOrEqual(3e-8);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(3.0196e-8);
    expect(niceTicks(5, 5).length).toBeGreaterThan(1);
    expect(niceTicks(Number.NaN, 1)).toEqual([]);
  });

  it('tickLabels never prints two ticks the same', () => {
    const labels = tickLabels(niceTicks(3e-8, 3.0196e-8));
    expect(new Set(labels).size).toBe(labels.length);
    expect(tickLabels([30, 30.2, 30.4])).toEqual(['30', '30.2', '30.4']);
    expect(tickLabels([1500, 25000, 3.2e6])).toEqual(['1.5K', '25K', '3.2M']);
  });
});

describe('feed formatting', () => {
  it('formatNano prints nano amounts as short TON or token numbers', () => {
    expect(formatNano('100000000')).toBe('0.1');
    expect(formatNano('1960000000')).toBe('1.96');
    expect(formatNano('61326658322903629')).toBe('61.3M');
    // TEST1's real second sell paid out 3 nanoTON: never shown as 0.
    expect(formatNano('3')).toBe('<0.0001');
    expect(formatNano('3', 2)).toBe('<0.01');
    expect(formatNano('0')).toBe('0');
  });

  it('timeAgo says how long ago, then the date after a day', () => {
    expect(timeAgo(100, 130)).toBe('just now');
    expect(timeAgo(100, 100 + 5 * 60)).toBe('5 min ago');
    expect(timeAgo(100, 100 + 3 * 3600)).toBe('3 h ago');
    expect(timeAgo(1795126821, 1795126821 + 3 * 86400)).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
  });

  it('txExplorerUrl turns the base64 hash into Tonviewer hex', () => {
    expect(txExplorerUrl('Y4/nwns5arjNv3/SIcxJbzxKSRDkwHbWzZ23KMWPuqk=', 'mainnet')).toBe(
      'https://tonviewer.com/transaction/638fe7c27b396ab8cdbf7fd221cc496f3c4a4910e4c076d6cd9db728c58fbaa9',
    );
    expect(txExplorerUrl('AAE=', 'testnet')).toBe('https://testnet.tonviewer.com/transaction/0001');
  });
});

describe('fetchTrades', () => {
  afterEach(() => vi.unstubAllGlobals());

  const stub = (status: number, body: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it('passes a good answer through', async () => {
    stub(200, { trades: [BUY], launchedAt: LAUNCH, tradeCount: 1, complete: true, truncated: false });
    expect(await fetchTrades('EQ x')).toEqual({ status: 'ok', trades: [BUY], launchedAt: LAUNCH, tradeCount: 1, complete: true, truncated: false });
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe('/api/trades?address=EQ%20x');
  });

  it('maps 404 and 400 to not-found, other failures to error', async () => {
    stub(404, { error: 'not a launchpad token' });
    expect(await fetchTrades('a')).toEqual({ status: 'not-found' });
    stub(400, { error: 'bad address' });
    expect(await fetchTrades('a')).toEqual({ status: 'not-found' });
    stub(503, { error: 'indexer unavailable' });
    expect(await fetchTrades('a')).toEqual({ status: 'error' });
    stub(200, { nope: true });
    expect(await fetchTrades('a')).toEqual({ status: 'error' });
  });

  it('never claims completeness the API did not state', async () => {
    stub(200, { trades: [] });
    expect(await fetchTrades('a')).toMatchObject({ status: 'ok', launchedAt: null, tradeCount: 0, complete: false, truncated: false });
  });
});

describe('timeTicks', () => {
  it('spreads ticks over a long span on whole minutes', () => {
    expect(timeTicks(0, 3600, 5)).toEqual([360, 1080, 1800, 2520, 3240]);
  });

  it('never repeats a minute or leaves the span on a short one', () => {
    const t0 = 6000 + 10;
    const ticks = timeTicks(t0, t0 + 180, 5);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks.every((t) => t >= t0 && t <= t0 + 180 && t % 60 === 0)).toBe(true);
    expect(ticks).toEqual([6060, 6120, 6180]);
  });

  it('gives a span with no whole minute in it one tick at its middle', () => {
    expect(timeTicks(6010, 6050, 3)).toEqual([6030]);
    expect(timeTicks(6010, 6010, 3)).toEqual([6010]);
  });
});

describe('newerTradeCount', () => {
  const history = (tradeCount: number, complete: boolean): TradeHistory => ({
    trades: [], launchedAt: LAUNCH, tradeCount, complete, truncated: false,
  });

  it('asks for the token again when a complete history counts a trade the token does not', () => {
    // QRECON: the page read the token at 1 trade, then someone bought and the indexer has both.
    expect(newerTradeCount(history(2, true), 1)).toBe(2);
  });

  it('leaves the token alone when the history counts the same trades or fewer', () => {
    expect(newerTradeCount(history(3, true), 3)).toBeNull();
    // The token was read after the history: it is the newer of the two.
    expect(newerTradeCount(history(3, true), 4)).toBeNull();
  });

  it('never lets a history still catching up stand in for a newer token', () => {
    expect(newerTradeCount(history(5, false), 3)).toBeNull();
  });

  it('does nothing while the token has no trade count', () => {
    expect(newerTradeCount(history(2, true), null)).toBeNull();
    expect(newerTradeCount(history(2, true), undefined)).toBeNull();
  });
});
