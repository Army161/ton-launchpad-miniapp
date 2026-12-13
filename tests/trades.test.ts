import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Address, beginCell } from '@ton/core';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { storeReferralPaidEvent, storeTradeEvent } from '../src/contracts/LaunchpadJetton';
import { BudgetSpentError, ChainUnavailableError } from '../api/_lib/toncenter';
import { blobTradeStore, indexPath, type BlobGet, type BlobPut, type StoredIndex, type TradeStore } from '../api/_lib/tradeStore';
import {
  MAX_TRADES_RETURNED,
  PAGE_SIZE,
  TRACE_BATCH,
  emptyIndex,
  mergeTrades,
  parseMinterTx,
  settleFromTrace,
  toncenterTradeSource,
  tradeViews,
  updateIndex,
  v3Client,
  validIndex,
  type IndexedTrade,
  type TradeIndex,
  type TradeSource,
  type V3Trace,
  type V3Transaction,
} from '../api/_lib/trades';
import {
  QRECON,
  QRECON_RAW,
  QRECON_TXS,
  TEST1,
  TEST1_RAW,
  TEST1_TXS,
  TEST1_WALLET_RAW,
  TRADER,
  TRADER_RAW,
  child,
  minterTx,
  test1Traces,
  traceAround,
} from './fixtures/mainnetTrades';

const friendly = (a: Address) => a.toString({ bounceable: true, testOnly: false });
const test1 = Address.parse(TEST1);
const qrecon = Address.parse(QRECON);

/** A TradeSource over fixed transactions and traces, counting its calls. */
function fakeSource(txs: V3Transaction[], traces: V3Trace[] = []) {
  const calls = { transactions: 0, traces: 0, tracesByTx: 0 };
  const source: TradeSource = {
    async transactions(_account, startLt, limit) {
      calls.transactions += 1;
      return txs
        .filter((t) => BigInt(t.lt) >= startLt)
        .sort((a, b) => (BigInt(a.lt) < BigInt(b.lt) ? -1 : 1))
        .slice(0, limit);
    },
    async traces(ids) {
      calls.traces += 1;
      return traces.filter((t) => ids.includes(t.trace_id));
    },
    async tracesByTx(hashes) {
      calls.tracesByTx += 1;
      const has = (n: V3Trace['trace'], h: string): boolean => n.tx_hash === h || (n.children ?? []).some((c) => has(c, h));
      return traces.filter((t) => hashes.some((h) => has(t.trace, h)));
    },
  };
  return { source, calls };
}

const tradeBody = (fields: { isBuy: boolean; ton: bigint; tokens: bigint; raised: bigint; cfee?: bigint; pfee?: bigint }) =>
  beginCell()
    .store(
      storeTradeEvent({
        $$type: 'TradeEvent',
        queryId: 0n,
        trader: Address.parse(TRADER),
        isBuy: fields.isBuy,
        tonAmount: fields.ton,
        tokenAmount: fields.tokens,
        creatorFee: fields.cfee ?? 0n,
        platformFee: fields.pfee ?? 0n,
        realTonRaised: fields.raised,
      }),
    )
    .endCell()
    .toBoc()
    .toString('base64');

const referralBody = (fee: bigint) =>
  beginCell()
    .store(
      storeReferralPaidEvent({
        $$type: 'ReferralPaidEvent',
        queryId: 0n,
        referrer: Address.parse(TRADER),
        trader: Address.parse(TRADER),
        referrerFee: fee,
      }),
    )
    .endCell()
    .toBoc()
    .toString('base64');

/** `n` synthetic buys of 1 token each on TEST1, with their own trace ids, plus their finished traces. */
function syntheticBuys(n: number) {
  const txs: V3Transaction[] = [];
  const traces: V3Trace[] = [];
  for (let i = 1; i <= n; i += 1) {
    const tx = minterTx(TEST1_RAW, {
      hash: `H${i}=`,
      lt: String(1000 + i),
      now: 1_800_000_000 + i,
      trace: `T${i}=`,
      op: '0x4c500003',
      src: TRADER_RAW,
      ext: [tradeBody({ isBuy: true, ton: 1n, tokens: 1n, raised: BigInt(i) })],
    });
    txs.push(tx);
    traces.push(traceAround(tx, [child(`M${i}=`, TEST1_WALLET_RAW, TEST1_RAW, '0x178d4519')]));
  }
  return { txs, traces };
}

const launched = (token: Address, launchedAt = 1): TradeIndex => ({ ...emptyIndex(token), launchedAt });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('parseMinterTx on real mainnet transactions', () => {
  it('reads the TEST1 launch time and no trade from its JettonSetup without a first buy', () => {
    expect(parseMinterTx(TEST1_TXS[0], friendly)).toEqual({ launchedAt: 1795126821 });
  });

  it('reads the TEST1 0.1 TON buy exactly as emitted', () => {
    expect(parseMinterTx(TEST1_TXS[1], friendly).trade).toEqual({
      hash: 'bRfR8jsk/WvYeI3gku4yXTia3N40tZWwWyCQ4w8e7xw=',
      lt: '117780507000007',
      at: 1795126982,
      traceId: 'E+s0Xf4bnRVOG26NQRvuCgZbjHtqBm7GC3CLitsnlVs=',
      trader: TRADER,
      isBuy: true,
      ton: '100000000',
      tokens: '3256030301016678',
      creatorFee: '1200000',
      platformFee: '800000',
      referrerFee: '0',
      realTonRaised: '98000000',
    });
  });

  it('reads both sells and ends the curve at 1 nanoTON raised', () => {
    const small = parseMinterTx(TEST1_TXS[2], friendly).trade;
    const big = parseMinterTx(TEST1_TXS[3], friendly).trade;
    expect(small).toMatchObject({ isBuy: false, ton: '3', tokens: '100000000', platformFee: '1', realTonRaised: '97999997' });
    expect(big).toMatchObject({ isBuy: false, ton: '97999996', tokens: '3256030201016678', realTonRaised: '1' });
  });

  it('reads both the launch and the creator buy from the QRECON JettonSetup', () => {
    const parsed = parseMinterTx(QRECON_TXS[0], friendly);
    expect(parsed.launchedAt).toBe(1797168241);
    expect(parsed.trade).toMatchObject({
      trader: TRADER,
      isBuy: true,
      ton: '2000000000',
      tokens: '61326658322903629',
      creatorFee: '24000000',
      platformFee: '16000000',
      realTonRaised: '1960000000',
    });
  });

  it('reads nothing from a failed transaction', () => {
    const failed = { ...TEST1_TXS[1], description: { aborted: true, compute_ph: { success: true }, action: { success: false } } };
    expect(parseMinterTx(failed, friendly)).toEqual({});
  });

  it('adds up the referral fees a buy paid', () => {
    const tx = minterTx(TEST1_RAW, {
      hash: 'R=',
      lt: '5',
      now: 5,
      trace: 'RT=',
      op: '0x4c500003',
      src: TRADER_RAW,
      ext: [tradeBody({ isBuy: true, ton: 10n, tokens: 7n, raised: 9n }), referralBody(40n)],
    });
    expect(parseMinterTx(tx, friendly).trade?.referrerFee).toBe('40');
  });
});

describe('settleFromTrace', () => {
  const [, buy, smallSell, sell] = TEST1_TXS;
  const trade = (tx: V3Transaction) => {
    const t = parseMinterTx(tx, friendly).trade;
    if (!t) throw new Error('no trade');
    return t;
  };

  it('settles the real buy by its successful mint', () => {
    expect(settleFromTrace(trade(buy), test1Traces()[0], test1)).toBe('settled');
  });

  it('fails a buy whose mint bounced', () => {
    const trace = traceAround(buy, [child('MINT=', TEST1_WALLET_RAW, TEST1_RAW, '0x178d4519', false)]);
    expect(settleFromTrace(trade(buy), trace, test1)).toBe('failed');
  });

  it('fails a buy whose finished trace has no mint', () => {
    expect(settleFromTrace(trade(buy), traceAround(buy, []), test1)).toBe('failed');
  });

  it('keeps a buy pending while its trace is unfinished', () => {
    expect(settleFromTrace(trade(buy), traceAround(buy, [], false), test1)).toBe('pending');
  });

  it('keeps a trade pending when its transaction is not in the trace', () => {
    expect(settleFromTrace(trade(buy), test1Traces()[1], test1)).toBe('pending');
  });

  it('ignores a mint-shaped message from another contract', () => {
    const trace = traceAround(buy, [child('FAKE=', TEST1_WALLET_RAW, TRADER_RAW, '0x178d4519')]);
    expect(settleFromTrace(trade(buy), trace, test1)).toBe('failed');
  });

  it('settles the real 3-nanoTON sell although its fee aborted at the treasury', () => {
    expect(settleFromTrace(trade(smallSell), test1Traces()[1], test1)).toBe('settled');
  });

  it('settles the real full sell by its payout', () => {
    expect(settleFromTrace(trade(sell), test1Traces()[2], test1)).toBe('settled');
  });

  it('does not settle a creator\'s sell on the creator fee alone', () => {
    const trace = traceAround(sell, [
      child('SPAY=', TRADER_RAW, TEST1_RAW, '0x00000000', false, 'Sell proceeds'),
      child('SFEE-C=', TRADER_RAW, TEST1_RAW, '0x00000000', true, 'Creator fee'),
    ]);
    expect(settleFromTrace(trade(sell), trace, test1)).toBe('failed');
  });

  it('reads the proceeds comment from toncenter\'s decoded form when the body is absent', () => {
    const payout = child('SPAY=', TRADER_RAW, TEST1_RAW, '0x00000000');
    payout.in_msg = { ...payout.in_msg, message_content: { decoded: { type: 'text_comment', comment: 'Sell proceeds' } } };
    expect(settleFromTrace(trade(sell), traceAround(sell, [payout]), test1)).toBe('settled');
  });

  it('fails a sell whose finished trace pays nobody', () => {
    const trace = traceAround(sell, [child('FEE=', Address.parseRaw(TEST1_RAW).toRawString(), TEST1_RAW, '0x00000000')]);
    expect(settleFromTrace(trade(sell), trace, test1)).toBe('failed');
  });
});

describe('mergeTrades and validIndex', () => {
  const t = (hash: string, lt: string): IndexedTrade => ({
    hash,
    lt,
    at: 1,
    traceId: 'x',
    trader: TRADER,
    isBuy: true,
    ton: '1',
    tokens: '1',
    creatorFee: '0',
    platformFee: '0',
    referrerFee: '0',
    realTonRaised: '1',
    status: 'pending',
  });

  it('adds only new trades and keeps them in lt order', () => {
    const index = emptyIndex(test1);
    expect(mergeTrades(index, [t('b', '20'), t('a', '10')])).toBe(2);
    expect(mergeTrades(index, [t('a', '10'), t('c', '15')])).toBe(1);
    expect(index.trades.map((x) => x.hash)).toEqual(['a', 'c', 'b']);
  });

  it('accepts a stored index for the same token and rejects anything else', () => {
    const index = { ...emptyIndex(test1), trades: [t('a', '10')] };
    expect(validIndex(JSON.parse(JSON.stringify(index)), test1)).not.toBeNull();
    expect(validIndex(index, qrecon)).toBeNull();
    expect(validIndex({ ...index, version: 2 }, test1)).toBeNull();
    expect(validIndex({ ...index, trades: [{ ...t('a', '10'), ton: '-1' }] }, test1)).toBeNull();
    expect(validIndex({ ...index, trades: [{ ...t('a', '10'), status: 'maybe' }] }, test1)).toBeNull();
    expect(validIndex(null, test1)).toBeNull();
  });
});

describe('updateIndex', () => {
  it('backfills the whole TEST1 history from an empty index and settles every trade', async () => {
    const { source, calls } = fakeSource(TEST1_TXS, test1Traces());
    const run = await updateIndex(emptyIndex(test1), test1, 3, source, friendly);
    expect(run.complete).toBe(true);
    expect(run.changed).toBe(true);
    expect(run.index.launchedAt).toBe(1795126821);
    expect(run.index.cursorLt).toBe('117782727000027');
    expect(run.index.trades.map((t) => [t.isBuy, t.status])).toEqual([
      [true, 'settled'],
      [false, 'settled'],
      [false, 'settled'],
    ]);
    expect(calls).toEqual({ transactions: 1, traces: 1, tracesByTx: 0 });
  });

  it('backfills QRECON, whose launch and first trade are one transaction', async () => {
    const tx = QRECON_TXS[0];
    const trace = traceAround(tx, [child('QMINT=', TEST1_WALLET_RAW, QRECON_RAW, '0x178d4519')]);
    const run = await updateIndex(emptyIndex(qrecon), qrecon, 1, fakeSource(QRECON_TXS, [trace]).source, friendly);
    expect(run.index.launchedAt).toBe(1797168241);
    expect(run.index.trades).toHaveLength(1);
    expect(run.index.trades[0].status).toBe('settled');
    expect(run.complete).toBe(true);
  });

  it('reads nothing when the index already holds every settled trade', async () => {
    const first = await updateIndex(emptyIndex(test1), test1, 3, fakeSource(TEST1_TXS, test1Traces()).source, friendly);
    const { source, calls } = fakeSource(TEST1_TXS, test1Traces());
    const again = await updateIndex(first.index, test1, 3, source, friendly);
    expect(calls).toEqual({ transactions: 0, traces: 0, tracesByTx: 0 });
    expect(again.changed).toBe(false);
    expect(again.complete).toBe(true);
  });

  it('pages through more transactions than one page holds and settles in batches', async () => {
    const n = PAGE_SIZE + 50;
    const { txs, traces } = syntheticBuys(n);
    const { source, calls } = fakeSource(txs, traces);
    const run = await updateIndex(launched(test1), test1, n, source, friendly);
    expect(run.index.trades).toHaveLength(n);
    expect(run.index.trades.every((t) => t.status === 'settled')).toBe(true);
    expect(calls.transactions).toBe(2);
    expect(calls.traces).toBe(Math.ceil(n / 20));
    expect(run.complete).toBe(true);
  });

  it('keeps what was read when the time budget runs out, and says it is incomplete', async () => {
    const n = PAGE_SIZE + 10;
    const { txs } = syntheticBuys(n);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const inner = fakeSource(txs).source;
    let pages = 0;
    const source: TradeSource = {
      async transactions(...args) {
        pages += 1;
        if (pages > 1) throw new BudgetSpentError();
        return inner.transactions(...args);
      },
      traces: inner.traces,
      tracesByTx: inner.tracesByTx,
    };
    const run = await updateIndex(launched(test1), test1, n, source, friendly);
    expect(run.index.trades).toHaveLength(PAGE_SIZE);
    expect(run.changed).toBe(true);
    expect(run.complete).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it('leaves trades pending when their traces cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const inner = fakeSource(TEST1_TXS).source;
    const source: TradeSource = {
      transactions: inner.transactions,
      async traces() {
        throw new ChainUnavailableError('down');
      },
      tracesByTx: inner.tracesByTx,
    };
    const run = await updateIndex(emptyIndex(test1), test1, 3, source, friendly);
    expect(run.index.trades.every((t) => t.status === 'pending')).toBe(true);
    expect(run.complete).toBe(false);
    expect(run.changed).toBe(true);
  });

  it('reports a trade count the chain has but toncenter does not show yet as incomplete', async () => {
    const run = await updateIndex(emptyIndex(test1), test1, 4, fakeSource(TEST1_TXS, test1Traces()).source, friendly);
    expect(run.index.trades).toHaveLength(3);
    expect(run.complete).toBe(false);
  });

  it('rethrows an error that is not about the chain', async () => {
    const source: TradeSource = {
      async transactions() {
        throw new TypeError('bug');
      },
      async traces() {
        return [];
      },
      async tracesByTx() {
        return [];
      },
    };
    await expect(updateIndex(emptyIndex(test1), test1, 1, source, friendly)).rejects.toThrow('bug');
  });

  it('finds the trace of a trade read before toncenter assigned it one, by the trade hash', async () => {
    const tx = QRECON_TXS[0];
    const trace = traceAround(tx, [child('QMINT=', TEST1_WALLET_RAW, QRECON_RAW, '0x178d4519')]);
    const { source, calls } = fakeSource([{ ...tx, trace_id: null }], [trace]);
    const run = await updateIndex(emptyIndex(qrecon), qrecon, 1, source, friendly);
    expect(calls.tracesByTx).toBe(1);
    expect(run.index.trades[0]).toMatchObject({ traceId: trace.trace_id, status: 'settled' });
    expect(run.changed).toBe(true);
    expect(run.complete).toBe(true);
  });
});

describe('toncenterTradeSource', () => {
  it('asks for one trace per id or hash, not toncenter\'s default of 10', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ traces: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const ids = Array.from({ length: TRACE_BATCH }, (_, i) => `id${i}`);
    const source = toncenterTradeSource('mainnet');
    await source.traces(ids);
    await source.tracesByTx(['h0', 'h1']);
    const [byId, byTx] = fetchMock.mock.calls.map((c) => new URL((c as unknown as [string])[0]).searchParams);
    expect(byId.getAll('trace_id')).toEqual(ids);
    expect(byId.get('limit')).toBe(String(TRACE_BATCH));
    expect(byTx.getAll('tx_hash')).toEqual(['h0', 'h1']);
    expect(byTx.get('limit')).toBe('2');
  });
});

describe('tradeViews', () => {
  it('counts TEST1 supply after every trade, back to zero after the last sell', async () => {
    const run = await updateIndex(emptyIndex(test1), test1, 3, fakeSource(TEST1_TXS, test1Traces()).source, friendly);
    const { trades, truncated } = tradeViews(run.index);
    expect(trades.map((t) => t.supplyAfter)).toEqual(['3256030301016678', '3256030201016678', '0']);
    expect(truncated).toBe(false);
  });

  it('returns only the newest trades of a long history but counts supply over all of them', async () => {
    const n = MAX_TRADES_RETURNED + 5;
    const { txs, traces } = syntheticBuys(n);
    const run = await updateIndex(launched(test1), test1, n, fakeSource(txs, traces).source, friendly);
    const { trades, truncated } = tradeViews(run.index);
    expect(truncated).toBe(true);
    expect(trades).toHaveLength(MAX_TRADES_RETURNED);
    expect(trades[0].hash).toBe('H6=');
    expect(trades.at(-1)?.supplyAfter).toBe(String(n));
  });
});

describe('v3Client', () => {
  const KEY = 'test-key-not-real';

  it('sends the API key only in a header', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ transactions: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await v3Client('https://example.test/api/v3', KEY, 1000).get('/transactions', [['account', '0:00']]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.test/api/v3/transactions?account=0%3A00');
    expect(url).not.toContain(KEY);
    expect((init.headers as Record<string, string>)['X-API-Key']).toBe(KEY);
  });

  it('reports an HTTP failure by status, without the key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('slow down', { status: 429 })));
    const err = await v3Client('https://example.test', KEY, 1000)
      .get('/x', [])
      .catch((e: unknown) => e);
    expect(err).toMatchObject({ response: { status: 429 } });
    expect(JSON.stringify(err) + String(err)).not.toContain(KEY);
  });

  it('reports a timeout the way the session retries it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new DOMException('timed out', 'TimeoutError');
      }),
    );
    await expect(v3Client('https://example.test', KEY, 1000).get('/x', [])).rejects.toMatchObject({ code: 'ETIMEDOUT' });
  });

  it('reports a cut-off body as a bad response', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"transac', { status: 200 })));
    await expect(v3Client('https://example.test', KEY, 1000).get('/x', [])).rejects.toMatchObject({ code: 'ERR_BAD_RESPONSE' });
  });
});

describe('blobTradeStore', () => {
  const stream = (value: unknown) => new Response(JSON.stringify(value)).body as ReadableStream<Uint8Array>;
  const found = (value: unknown, etag: string) =>
    ({ statusCode: 200, stream: stream(value), headers: new Headers(), blob: { etag } }) as unknown as Awaited<ReturnType<BlobGet>>;
  const notModified = (etag: string) =>
    ({ statusCode: 304, stream: null, headers: new Headers(), blob: { etag } }) as unknown as Awaited<ReturnType<BlobGet>>;

  function deps(over: Partial<{ get: BlobGet; put: BlobPut; hasToken: () => boolean }> = {}) {
    return {
      get: vi.fn(async () => null) as unknown as BlobGet,
      put: vi.fn(async () => ({ etag: 'new' })) as unknown as BlobPut,
      hasToken: () => true,
      ...over,
    };
  }

  it('keeps indexes per environment, network and token', () => {
    expect(indexPath(test1, 'mainnet', 'production')).toBe(`trades/v1/production/mainnet/0_${TEST1_RAW.slice(2).toLowerCase()}.json`);
  });

  it('keeps the index in instance memory when no Blob store is connected', async () => {
    const d = deps({ hasToken: () => false });
    const store = blobTradeStore(d);
    const first = await store.load(test1, 'mainnet');
    first.index.launchedAt = 7;
    await store.save(first, 'mainnet');
    expect((await store.load(test1, 'mainnet')).index.launchedAt).toBe(7);
    expect(d.get).not.toHaveBeenCalled();
    expect(d.put).not.toHaveBeenCalled();
  });

  it('starts empty when nothing is stored and creates the file on save', async () => {
    const d = deps();
    const store = blobTradeStore(d);
    const loaded = await store.load(test1, 'mainnet');
    expect(loaded).toEqual({ index: emptyIndex(test1), etag: null, writable: true });
    await store.save(loaded, 'mainnet');
    // Create only: an instance that also started empty and saved first must not be overwritten.
    expect(d.put).toHaveBeenCalledWith(expect.any(String), expect.any(String), expect.objectContaining({ allowOverwrite: false }));
  });

  it('neither throws nor keeps its copy when another instance created the file first', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const d = deps({ put: vi.fn(async () => { throw new Error('This blob already exists'); }) as unknown as BlobPut });
    const store = blobTradeStore(d);
    const loaded = await store.load(test1, 'mainnet');
    loaded.index.launchedAt = 5;
    await expect(store.save(loaded, 'mainnet')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    // The failed copy is not kept: the next load reads the stored file again.
    await store.load(test1, 'mainnet');
    expect(d.get).toHaveBeenCalledTimes(2);
  });

  it('writes back only over the version it read', async () => {
    const stored = launched(test1, 9);
    const d = deps({ get: vi.fn(async () => found(stored, 'v1')) as unknown as BlobGet });
    const store = blobTradeStore(d);
    const loaded = await store.load(test1, 'mainnet');
    expect(loaded).toMatchObject({ etag: 'v1', writable: true });
    expect(loaded.index.launchedAt).toBe(9);
    await store.save(loaded, 'mainnet');
    const options = (d.put as unknown as ReturnType<typeof vi.fn>).mock.calls[0][2];
    expect(options).toMatchObject({ ifMatch: 'v1', addRandomSuffix: false });
    expect(options).not.toHaveProperty('allowOverwrite');
  });

  it('uses its copy when the stored version has not changed', async () => {
    const get = vi.fn().mockResolvedValueOnce(found(launched(test1, 9), 'v1')).mockResolvedValueOnce(notModified('v1'));
    const store = blobTradeStore(deps({ get: get as unknown as BlobGet }));
    await store.load(test1, 'mainnet');
    const second = await store.load(test1, 'mainnet');
    expect(get.mock.calls[1][1]).toMatchObject({ ifNoneMatch: 'v1', useCache: false });
    expect(second.index.launchedAt).toBe(9);
  });

  it('rebuilds a stored file it cannot use, replacing that version', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = blobTradeStore(deps({ get: vi.fn(async () => found({ version: 0 }, 'old')) as unknown as BlobGet }));
    expect(await store.load(test1, 'mainnet')).toEqual({ index: emptyIndex(test1), etag: 'old', writable: true });
  });

  it('never writes after a failed read, so a fuller index cannot be overwritten', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const d = deps({
      get: vi.fn(async () => {
        throw new Error('store down');
      }) as unknown as BlobGet,
    });
    const store = blobTradeStore(d);
    const loaded = await store.load(test1, 'mainnet');
    expect(loaded.writable).toBe(false);
    await store.save(loaded, 'mainnet');
    expect(d.put).not.toHaveBeenCalled();
  });

  it('drops a write that lost the race to another instance', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = blobTradeStore(
      deps({
        put: vi.fn(async () => {
          throw new BlobPreconditionFailedError();
        }) as unknown as BlobPut,
      }),
    );
    const stored: StoredIndex = { index: launched(test1), etag: 'v1', writable: true };
    await expect(store.save(stored, 'mainnet')).resolves.toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });
});

// ── The endpoint ─────────────────────────────────────────────────────────────

const chain = vi.hoisted(() => ({
  serverFactory: vi.fn(),
  readLaunchpadToken: vi.fn(),
  chainSession: vi.fn(() => ({})),
}));
vi.mock('../api/_lib/chain', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/_lib/chain')>()),
  ...chain,
}));

type Answer = { status: number; headers: Record<string, string>; body: unknown };
type Handler = (req: VercelRequest, res: VercelResponse) => unknown;

async function call(handler: Handler, query: Record<string, string>, method = 'GET'): Promise<Answer> {
  const answer: Answer = { status: 200, headers: {}, body: undefined };
  const res = {
    setHeader(name: string, value: string) {
      answer.headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      answer.status = code;
      return res;
    },
    json(body: unknown) {
      answer.body = body;
      return res;
    },
  };
  await handler({ method, query } as unknown as VercelRequest, res as unknown as VercelResponse);
  return answer;
}

function memoryStore(): TradeStore & { saves: number } {
  const map = new Map<string, TradeIndex>();
  const store = {
    saves: 0,
    async load(token: Address) {
      const index = map.get(token.toRawString());
      return { index: index ? structuredClone(index) : emptyIndex(token), etag: null, writable: true };
    },
    async save(stored: StoredIndex) {
      store.saves += 1;
      map.set(stored.index.token, structuredClone(stored.index));
    },
  };
  return store;
}

describe('GET /api/trades', () => {
  async function handlerWith(source: TradeSource, store = memoryStore()) {
    const { tradesHandler } = await import('../api/trades');
    return { handler: tradesHandler({ store, source: () => source }), store };
  }

  const FACTORY = Address.parse('EQBJLEGjCAaZ7hLmW1LoJNa59nU6h4F56vhlk4s-4GKh9-55');

  afterEach(() => {
    chain.serverFactory.mockReset();
    chain.readLaunchpadToken.mockReset();
  });

  it('answers only GET', async () => {
    const { handler } = await handlerWith(fakeSource([]).source);
    expect((await call(handler, { address: TEST1 }, 'POST')).status).toBe(405);
  });

  it('is unavailable without a factory and rejects a bad address', async () => {
    const { handler } = await handlerWith(fakeSource([]).source);
    chain.serverFactory.mockReturnValue(null);
    expect((await call(handler, { address: TEST1 })).status).toBe(503);
    chain.serverFactory.mockReturnValue(FACTORY);
    expect((await call(handler, { address: 'nope' })).status).toBe(400);
  });

  it('answers 404 for an address that is not one of our tokens', async () => {
    const { handler } = await handlerWith(fakeSource([]).source);
    chain.serverFactory.mockReturnValue(FACTORY);
    chain.readLaunchpadToken.mockResolvedValue(null);
    expect((await call(handler, { address: TEST1 })).status).toBe(404);
  });

  it('backfills TEST1 and lets a caught-up answer be shared briefly', async () => {
    const { source } = fakeSource(TEST1_TXS, test1Traces());
    const { handler, store } = await handlerWith(source);
    chain.serverFactory.mockReturnValue(FACTORY);
    chain.readLaunchpadToken.mockResolvedValue({ tradeCount: 3 });
    const answer = await call(handler, { address: TEST1 });
    expect(answer.status).toBe(200);
    expect(answer.headers['cache-control']).toContain('s-maxage=5');
    const body = answer.body as { trades: Array<{ status: string; supplyAfter: string }>; launchedAt: number; complete: boolean; tradeCount: number };
    expect(body).toMatchObject({ launchedAt: 1795126821, complete: true, tradeCount: 3, truncated: false });
    expect(body.trades.map((t) => t.status)).toEqual(['settled', 'settled', 'settled']);
    expect(body.trades.at(-1)?.supplyAfter).toBe('0');
    expect(store.saves).toBe(1);
  });

  it('does not cache an answer that is still catching up', async () => {
    const { handler } = await handlerWith(fakeSource(TEST1_TXS, test1Traces()).source);
    chain.serverFactory.mockReturnValue(FACTORY);
    chain.readLaunchpadToken.mockResolvedValue({ tradeCount: 4 });
    const answer = await call(handler, { address: TEST1 });
    expect(answer.status).toBe(200);
    expect(answer.headers['cache-control']).toBe('no-store');
    expect(answer.body).toMatchObject({ complete: false });
  });

  it('shares one indexing run between concurrent requests for a token', async () => {
    const { source, calls } = fakeSource(TEST1_TXS, test1Traces());
    const { handler } = await handlerWith(source);
    chain.serverFactory.mockReturnValue(FACTORY);
    chain.readLaunchpadToken.mockResolvedValue({ tradeCount: 3 });
    const [a, b] = await Promise.all([call(handler, { address: TEST1 }), call(handler, { address: TEST1 })]);
    expect(a.body).toEqual(b.body);
    expect(calls.transactions).toBe(1);
  });

  it('does not call a shared run complete for a request that read a higher trade count', async () => {
    const { source, calls } = fakeSource(TEST1_TXS, test1Traces());
    const { handler } = await handlerWith(source);
    chain.serverFactory.mockReturnValue(FACTORY);
    // The first request starts the run at 3 trades; a fourth trade lands before the second request reads the token.
    chain.readLaunchpadToken.mockResolvedValueOnce({ tradeCount: 3 }).mockResolvedValueOnce({ tradeCount: 4 });
    const [a, b] = await Promise.all([call(handler, { address: TEST1 }), call(handler, { address: TEST1 })]);
    expect(calls.transactions).toBe(1);
    expect(a.body).toMatchObject({ complete: true, tradeCount: 3 });
    expect(b.body).toMatchObject({ complete: false, tradeCount: 4 });
    expect(b.headers['cache-control']).toBe('no-store');
    expect(b.body).not.toHaveProperty('indexed');
  });

  it('answers 503 with Retry-After when the token cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { handler } = await handlerWith(fakeSource([]).source);
    chain.serverFactory.mockReturnValue(FACTORY);
    chain.readLaunchpadToken.mockRejectedValue(new ChainUnavailableError('down'));
    const answer = await call(handler, { address: TEST1 });
    expect(answer.status).toBe(503);
    expect(answer.headers['retry-after']).toBeDefined();
  });
});
