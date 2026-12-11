import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addPendingTrade,
  belongsToView,
  listPendingTrades,
  newQueryId,
  PENDING_EVENT,
  PENDING_KEY,
  removePendingTrade,
  tradeConfirmed,
  type PendingTrade,
} from '../src/lib/pendingTrades';

// The suite runs in node: a Map-backed localStorage stands in for the browser's.
const store = new Map<string, string>();
const stub = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

const trade = (over: Partial<PendingTrade> = {}): PendingTrade => ({
  id: 'w:1',
  kind: 'buy',
  token: 'EQtoken',
  holder: 'UQholder',
  queryId: '1',
  startBalance: '1000',
  amount: '500',
  tonAmount: '2000000000',
  createdAt: Date.now(),
  ...over,
});

beforeEach(() => {
  store.clear();
  (globalThis as Record<string, unknown>).localStorage = stub;
});
afterEach(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
});

describe('pending trade storage', () => {
  it('round-trips add, list and remove', () => {
    addPendingTrade(trade());
    addPendingTrade(trade({ id: 'w:2', token: 'EQother' }));
    expect(listPendingTrades().map((t) => t.id)).toEqual(['w:1', 'w:2']);
    expect(listPendingTrades({ token: 'EQtoken' }).map((t) => t.id)).toEqual(['w:1']);
    expect(listPendingTrades({ holder: 'nobody' })).toEqual([]);
    removePendingTrade('w:1');
    expect(listPendingTrades().map((t) => t.id)).toEqual(['w:2']);
  });

  it('adding the same id twice keeps one entry', () => {
    addPendingTrade(trade());
    addPendingTrade(trade());
    expect(listPendingTrades()).toHaveLength(1);
  });

  it('drops entries older than 24 hours', () => {
    addPendingTrade(trade({ id: 'old', createdAt: Date.now() - 24 * 60 * 60 * 1000 - 1 }));
    addPendingTrade(trade({ id: 'fresh', createdAt: Date.now() - 60 * 60 * 1000 }));
    expect(listPendingTrades().map((t) => t.id)).toEqual(['fresh']);
  });

  it('drops malformed entries and survives bad JSON', () => {
    store.set(PENDING_KEY, JSON.stringify([trade(), { id: 'x' }, null, 5, trade({ id: 'bad', amount: 'abc' }), trade({ id: 'k', kind: 'swap' as 'buy' })]));
    expect(listPendingTrades().map((t) => t.id)).toEqual(['w:1']);
    store.set(PENDING_KEY, '{not json');
    expect(listPendingTrades()).toEqual([]);
    store.set(PENDING_KEY, '{"a":1}');
    expect(listPendingTrades()).toEqual([]);
  });

  it('never throws when storage is unavailable', () => {
    const boom = () => {
      throw new Error('denied');
    };
    (globalThis as Record<string, unknown>).localStorage = { getItem: boom, setItem: boom, removeItem: boom };
    expect(() => addPendingTrade(trade())).not.toThrow();
    expect(() => removePendingTrade('w:1')).not.toThrow();
    expect(listPendingTrades()).toEqual([]);
    delete (globalThis as Record<string, unknown>).localStorage;
    expect(() => addPendingTrade(trade())).not.toThrow();
    expect(listPendingTrades()).toEqual([]);
  });

  it('addPendingTrade returns false when storage refuses the write', () => {
    const boom = () => {
      throw new Error('denied');
    };
    (globalThis as Record<string, unknown>).localStorage = { getItem: boom, setItem: boom, removeItem: boom };
    expect(addPendingTrade(trade())).toBe(false);
    delete (globalThis as Record<string, unknown>).localStorage;
    expect(addPendingTrade(trade())).toBe(false);
  });

  it('addPendingTrade returns true when the trade was saved', () => {
    expect(addPendingTrade(trade())).toBe(true);
    expect(listPendingTrades().map((t) => t.id)).toEqual(['w:1']);
  });
});

describe('tradeConfirmed', () => {
  it('buy: needs the balance to rise by at least minTokensOut', () => {
    const t = trade({ startBalance: '1000', amount: '500' });
    expect(tradeConfirmed(t, 1499n)).toBe(false);
    expect(tradeConfirmed(t, 1500n)).toBe(true);
    expect(tradeConfirmed(t, 9000n)).toBe(true);
    expect(tradeConfirmed(t, 1000n)).toBe(false);
  });

  it('sell: needs the balance to fall by at least the amount sold', () => {
    const t = trade({ kind: 'sell', startBalance: '1000', amount: '400' });
    expect(tradeConfirmed(t, 601n)).toBe(false);
    expect(tradeConfirmed(t, 600n)).toBe(true);
    expect(tradeConfirmed(t, 0n)).toBe(true);
    expect(tradeConfirmed(t, 1000n)).toBe(false);
  });

  it('a zero amount never confirms', () => {
    expect(tradeConfirmed(trade({ amount: '0' }), 5000n)).toBe(false);
    expect(tradeConfirmed(trade({ kind: 'sell', amount: '0' }), 0n)).toBe(false);
  });
});

describe('newQueryId', () => {
  it('is non-zero, fits 64 bits and does not repeat across 100 calls', () => {
    const ids = Array.from({ length: 100 }, () => newQueryId());
    expect(new Set(ids).size).toBe(100);
    for (const id of ids) {
      expect(id).toBeGreaterThan(0n);
      expect(id).toBeLessThan(1n << 64n);
    }
  });
});

describe('belongsToView', () => {
  const t = { token: 'EQtoken', holder: 'UQwallet' };

  it('accepts a trade for the token and wallet on screen', () => {
    expect(belongsToView(t, { token: 'EQtoken', holder: 'UQwallet' })).toBe(true);
  });

  it('rejects a late wallet answer after the user switched wallets or tokens', () => {
    expect(belongsToView(t, { token: 'EQtoken', holder: 'UQother' })).toBe(false);
    expect(belongsToView(t, { token: 'EQother', holder: 'UQwallet' })).toBe(false);
  });

  it('rejects it once the page is gone', () => {
    expect(belongsToView(t, null)).toBe(false);
  });
});

describe('pending trade change event', () => {
  let events: number;
  const count = () => void events++;
  beforeEach(() => {
    events = 0;
    const target = new EventTarget();
    target.addEventListener(PENDING_EVENT, count);
    (globalThis as Record<string, unknown>).window = target;
  });
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).window;
  });

  it('fires PENDING_EVENT on window after a trade is saved and after it is removed', () => {
    addPendingTrade(trade());
    expect(events).toBe(1);
    removePendingTrade('w:1');
    expect(events).toBe(2);
  });

  it('fires nothing when storage refuses the write', () => {
    const boom = () => {
      throw new Error('denied');
    };
    (globalThis as Record<string, unknown>).localStorage = { getItem: () => null, setItem: boom, removeItem: boom };
    expect(addPendingTrade(trade())).toBe(false);
    removePendingTrade('w:1');
    expect(events).toBe(0);
  });
});
