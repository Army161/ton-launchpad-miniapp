/**
 * Trade indexer for the Token Terminal's price chart and Activity feed (ADR-015).
 *
 * Every curve trade emits a TradeEvent external message from the token's minter (launchpad_jetton.tact), carrying
 * the trader, the side, the TON and token amounts, the fees and the curve's realTonRaised after the trade. This
 * module reads those events from the minter's transactions (toncenter v3), keeps them in an index per token, and
 * settles each trade by its trace, never by a balance delta:
 * - a buy is settled when the minter's internal_transfer (op 0x178d4519) to the buyer's jetton wallet succeeded in
 *   the same trace, and failed when that transfer failed (the mint bounced) or never ran in a finished trace;
 * - a sell is settled when the minter's payout reached the seller (a successful transaction on the seller's account
 *   whose message came from the minter, in the same trace), and failed when a finished trace has none.
 * Until its trace is finished a trade is pending. Fee transfers are not required to succeed: a fee sent to an
 * uninitialised wallet can show as aborted without the trade being affected.
 *
 * The minter only emits TradeEvent from a transaction whose compute and action phases succeeded, so every event read
 * here changed the curve. Supply after each trade is the running sum of minted minus burned tokens, which is exactly
 * how the minter keeps totalSupply; with realTonRaised it gives the curve price after every trade.
 */
import { Address, Cell } from '@ton/core';
import { loadReferralPaidEvent, loadTokenLaunched, loadTradeEvent } from '../../src/contracts/LaunchpadJetton.js';
import { BudgetSpentError, ChainUnavailableError, callPolicy, toncenterSession, type ToncenterSession } from './toncenter.js';

export const OP_TOKEN_LAUNCHED = 0x4c500101;
export const OP_TRADE_EVENT = 0x4c500102;
export const OP_REFERRAL_PAID = 0x4c500105;
/** JettonTransferInternal, the minter's mint to a buyer's jetton wallet. */
export const OP_INTERNAL_TRANSFER = 0x178d4519;

export type TradeStatus = 'settled' | 'pending' | 'failed';

/** One curve trade as the index stores it. Amounts are nano strings; `at` is unix seconds. */
export type IndexedTrade = {
  /** Base64 hash of the minter transaction that emitted the TradeEvent. */
  hash: string;
  lt: string;
  at: number;
  traceId: string;
  /** Friendly (bounceable) address of the buyer or seller. */
  trader: string;
  isBuy: boolean;
  /** Gross TON of the trade: TON paid for a buy, TON taken from the curve (before fees) for a sell. */
  ton: string;
  tokens: string;
  creatorFee: string;
  platformFee: string;
  referrerFee: string;
  /** Curve's real TON after the trade, as the minter emitted it. */
  realTonRaised: string;
  status: TradeStatus;
};

export type TradeIndex = {
  version: 1;
  /** Raw address of the token (minter). */
  token: string;
  /** When the minter was set up (TokenLaunched), unix seconds; null until that transaction has been read. */
  launchedAt: number | null;
  /** Logical time of the last minter transaction read; paging resumes after it. */
  cursorLt: string;
  /** Ascending by lt. */
  trades: IndexedTrade[];
};

export const emptyIndex = (token: Address): TradeIndex => ({
  version: 1,
  token: token.toRawString(),
  launchedAt: null,
  cursorLt: '0',
  trades: [],
});

// ── toncenter v3 shapes (the fields this module reads) ───────────────────────

export type V3Message = {
  source?: string | null;
  destination?: string | null;
  opcode?: string | null;
  message_content?: { body?: string | null; decoded?: { type?: string; comment?: string } | null } | null;
};

export type V3Description = {
  aborted?: boolean;
  compute_ph?: { success?: boolean; skipped?: boolean } | null;
  action?: { success?: boolean } | null;
};

export type V3Transaction = {
  account?: string;
  hash: string;
  lt: string;
  now: number;
  trace_id?: string | null;
  description?: V3Description | null;
  in_msg?: V3Message | null;
  out_msgs?: V3Message[] | null;
};

export type V3TraceNode = { tx_hash: string; children?: V3TraceNode[] | null };

export type V3Trace = {
  trace_id: string;
  is_incomplete?: boolean;
  trace_info?: { trace_state?: string } | null;
  trace: V3TraceNode;
  transactions: Record<string, V3Transaction>;
};

/** A transaction whose compute and action phases both ran and succeeded. */
export function succeeded(tx: V3Transaction): boolean {
  const d = tx.description;
  if (!d || d.aborted) return false;
  if (d.compute_ph?.success !== true) return false;
  return d.action?.success !== false;
}

function sameAddress(a: string | null | undefined, b: Address): boolean {
  if (!a) return false;
  try {
    return Address.parse(a).equals(b);
  } catch {
    return false;
  }
}

/** The text comment a message carries (op 0 + UTF-8), read from its body, else from toncenter's decoded form. */
function commentOf(m: V3Message | null | undefined): string | null {
  const body = m?.message_content?.body;
  if (body) {
    try {
      const s = Cell.fromBase64(body).beginParse();
      if (s.remainingBits >= 32 && s.loadUint(32) === 0) return s.loadStringTail();
      return null;
    } catch {
      return null;
    }
  }
  const decoded = m?.message_content?.decoded;
  return decoded?.type === 'text_comment' && typeof decoded.comment === 'string' ? decoded.comment : null;
}

/** The comment on the minter's payout to a seller (launchpad_jetton.tact); its fee messages say "Creator fee"/"Platform fee". */
export const SELL_PROCEEDS_COMMENT = 'Sell proceeds';

function opcodeOf(m: V3Message | null | undefined): number | null {
  if (!m?.opcode) return null;
  const n = Number.parseInt(m.opcode, 16);
  return Number.isFinite(n) ? n : null;
}

export type ParsedTx = {
  launchedAt?: number;
  trade?: Omit<IndexedTrade, 'status'>;
};

/**
 * Reads one minter transaction: the TokenLaunched and TradeEvent (with ReferralPaidEvent) it emitted, if any. A
 * failed transaction emits nothing and changed nothing, so it yields nothing. `friendly` formats the trader.
 */
export function parseMinterTx(tx: V3Transaction, friendly: (a: Address) => string): ParsedTx {
  if (!succeeded(tx)) return {};
  const out: ParsedTx = {};
  let referrerFee = 0n;
  let trade: Omit<IndexedTrade, 'status' | 'referrerFee'> | undefined;
  for (const m of tx.out_msgs ?? []) {
    if (m.destination || !m.message_content?.body) continue; // external out messages only
    let slice;
    try {
      slice = Cell.fromBase64(m.message_content.body).beginParse();
    } catch {
      continue;
    }
    if (slice.remainingBits < 32) continue;
    const op = slice.preloadUint(32);
    if (op === OP_TRADE_EVENT) {
      const e = loadTradeEvent(slice);
      trade = {
        hash: tx.hash,
        lt: tx.lt,
        at: tx.now,
        traceId: tx.trace_id ?? '',
        trader: friendly(e.trader),
        isBuy: e.isBuy,
        ton: e.tonAmount.toString(),
        tokens: e.tokenAmount.toString(),
        creatorFee: e.creatorFee.toString(),
        platformFee: e.platformFee.toString(),
        realTonRaised: e.realTonRaised.toString(),
      };
    } else if (op === OP_REFERRAL_PAID) {
      referrerFee += loadReferralPaidEvent(slice).referrerFee;
    } else if (op === OP_TOKEN_LAUNCHED) {
      loadTokenLaunched(slice); // checks the layout
      out.launchedAt = tx.now;
    }
  }
  if (trade) out.trade = { ...trade, referrerFee: referrerFee.toString() };
  return out;
}

function findNode(node: V3TraceNode, hash: string): V3TraceNode | null {
  if (node.tx_hash === hash) return node;
  for (const child of node.children ?? []) {
    const found = findNode(child, hash);
    if (found) return found;
  }
  return null;
}

/** A trace toncenter has finished: no transaction of it is still to come. */
export function traceFinished(trace: V3Trace): boolean {
  return trace.is_incomplete !== true && trace.trace_info?.trace_state === 'complete';
}

/** Settles one trade by its trace (see the module comment). */
export function settleFromTrace(
  trade: Pick<IndexedTrade, 'hash' | 'isBuy' | 'trader'>,
  trace: V3Trace,
  minter: Address,
): TradeStatus {
  const node = findNode(trace.trace, trade.hash);
  const finished = traceFinished(trace);
  if (!node) return 'pending';
  const children = (node.children ?? [])
    .map((c) => trace.transactions[c.tx_hash])
    .filter((tx): tx is V3Transaction => Boolean(tx))
    .filter((tx) => sameAddress(tx.in_msg?.source, minter));

  if (trade.isBuy) {
    const mint = children.find((tx) => opcodeOf(tx.in_msg) === OP_INTERNAL_TRANSFER);
    if (mint) return succeeded(mint) ? 'settled' : 'failed';
    return finished ? 'failed' : 'pending';
  }
  let trader: Address;
  try {
    trader = Address.parse(trade.trader);
  } catch {
    return finished ? 'failed' : 'pending';
  }
  // A seller who is also the creator (or treasury) gets a fee message too, so only the proceeds message counts.
  const payout = children.find(
    (tx) => sameAddress(tx.account, trader) && commentOf(tx.in_msg) === SELL_PROCEEDS_COMMENT && succeeded(tx),
  );
  if (payout) return 'settled';
  return finished ? 'failed' : 'pending';
}

/** Adds trades the index does not hold yet (by transaction hash), keeping lt order. Returns how many were new. */
export function mergeTrades(index: TradeIndex, incoming: IndexedTrade[]): number {
  const known = new Set(index.trades.map((t) => t.hash));
  const fresh = incoming.filter((t) => !known.has(t.hash));
  if (fresh.length === 0) return 0;
  index.trades = [...index.trades, ...fresh].sort((a, b) => {
    const d = BigInt(a.lt) - BigInt(b.lt);
    return d < 0n ? -1 : d > 0n ? 1 : 0;
  });
  return fresh.length;
}

// ── Stored index validation ──────────────────────────────────────────────────

const isNano = (v: unknown) => typeof v === 'string' && /^\d+$/.test(v);
const STATUSES = new Set<unknown>(['settled', 'pending', 'failed']);

function isTrade(v: unknown): v is IndexedTrade {
  if (typeof v !== 'object' || v === null) return false;
  const t = v as Record<string, unknown>;
  return (
    typeof t.hash === 'string' &&
    isNano(t.lt) &&
    typeof t.at === 'number' &&
    typeof t.traceId === 'string' &&
    typeof t.trader === 'string' &&
    typeof t.isBuy === 'boolean' &&
    isNano(t.ton) &&
    isNano(t.tokens) &&
    isNano(t.creatorFee) &&
    isNano(t.platformFee) &&
    isNano(t.referrerFee) &&
    isNano(t.realTonRaised) &&
    STATUSES.has(t.status)
  );
}

/** A stored index for `token`, or null when the value is not one (another version, damaged, another token). */
export function validIndex(value: unknown, token: Address): TradeIndex | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || v.token !== token.toRawString()) return null;
  if (!(v.launchedAt === null || typeof v.launchedAt === 'number')) return null;
  if (!isNano(v.cursorLt) || !Array.isArray(v.trades) || !v.trades.every(isTrade)) return null;
  return value as TradeIndex;
}

// ── Indexing run ─────────────────────────────────────────────────────────────

export type TradeSource = {
  /** Minter transactions with lt >= startLt, ascending, at most `limit`. */
  transactions(account: Address, startLt: bigint, limit: number): Promise<V3Transaction[]>;
  /** Traces by id; ids toncenter does not know are left out. */
  traces(ids: string[]): Promise<V3Trace[]>;
  /** Traces that contain any of these transaction hashes; hashes toncenter does not know are left out. */
  tracesByTx(hashes: string[]): Promise<V3Trace[]>;
};

export const PAGE_SIZE = 100;
/** Trace ids per toncenter request; keeps the query string short. */
export const TRACE_BATCH = 20;

export type IndexRun = {
  index: TradeIndex;
  /** True when the index changed and should be saved. */
  changed: boolean;
  /** False when the run stopped before reading everything (toncenter time ran out); a later run continues. */
  complete: boolean;
};

/**
 * Brings `index` up to date: reads minter transactions after its cursor (only when it holds fewer trades than the
 * minter's live trade count, or the launch time is unknown), then settles pending trades by their traces. When
 * toncenter stops answering part way, what was read is kept and the run reports `complete: false`.
 */
export async function updateIndex(
  index: TradeIndex,
  minter: Address,
  liveTradeCount: number,
  source: TradeSource,
  friendly: (a: Address) => string,
): Promise<IndexRun> {
  let changed = false;
  let complete = true;

  try {
    while (index.trades.length < liveTradeCount || index.launchedAt === null) {
      const page = await source.transactions(minter, BigInt(index.cursorLt) + 1n, PAGE_SIZE);
      const fresh: IndexedTrade[] = [];
      for (const tx of page) {
        const parsed = parseMinterTx(tx, friendly);
        if (parsed.launchedAt !== undefined && index.launchedAt === null) {
          index.launchedAt = parsed.launchedAt;
          changed = true;
        }
        if (parsed.trade) fresh.push({ ...parsed.trade, status: 'pending' });
        if (BigInt(tx.lt) > BigInt(index.cursorLt)) {
          index.cursorLt = tx.lt;
          changed = true;
        }
      }
      if (mergeTrades(index, fresh) > 0) changed = true;
      if (page.length < PAGE_SIZE) break; // read up to the newest transaction toncenter has
    }

    // A trade read before toncenter assigned its trace has no trace id; find its trace by the trade's own hash.
    const untraced = index.trades.filter((t) => t.status === 'pending' && !t.traceId);
    for (let i = 0; i < untraced.length; i += TRACE_BATCH) {
      const batch = untraced.slice(i, i + TRACE_BATCH);
      const traces = await source.tracesByTx(batch.map((t) => t.hash));
      for (const trade of batch) {
        const trace = traces.find((t) => findNode(t.trace, trade.hash));
        if (!trace) continue;
        trade.traceId = trace.trace_id;
        changed = true;
      }
    }

    const pending = index.trades.filter((t) => t.status === 'pending' && t.traceId);
    for (let i = 0; i < pending.length; i += TRACE_BATCH) {
      const batch = pending.slice(i, i + TRACE_BATCH);
      const traces = await source.traces([...new Set(batch.map((t) => t.traceId))]);
      const byId = new Map(traces.map((t) => [t.trace_id, t]));
      for (const trade of batch) {
        const trace = byId.get(trade.traceId);
        if (!trace) continue;
        const status = settleFromTrace(trade, trace, minter);
        if (status !== trade.status) {
          trade.status = status;
          changed = true;
        }
      }
    }
  } catch (err) {
    if (!(err instanceof ChainUnavailableError)) throw err;
    if (!(err instanceof BudgetSpentError)) console.warn('[trades] toncenter:', err.message);
    complete = false;
  }

  if (index.trades.length < liveTradeCount) complete = false;
  return { index, changed, complete };
}

// ── toncenter v3 client ──────────────────────────────────────────────────────

export type V3Client = { get<T>(path: string, params: Array<[string, string]>): Promise<T> };

/**
 * A fetch client for toncenter v3 whose failures look like the axios errors the session retries: HTTP status in
 * `response.status`, a timeout or no answer as `code`. The API key travels in a header and never into an error.
 */
export function v3Client(baseUrl: string, apiKey: string | undefined, timeoutMs: number): V3Client {
  return {
    async get<T>(path: string, params: Array<[string, string]>): Promise<T> {
      const qs = new URLSearchParams(params).toString();
      let res: Response;
      try {
        res = await fetch(`${baseUrl}${path}?${qs}`, {
          headers: apiKey ? { 'X-API-Key': apiKey, Accept: 'application/json' } : { Accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (e) {
        const name = e instanceof Error ? e.name : '';
        throw Object.assign(new Error('toncenter v3: no answer'), {
          code: name === 'TimeoutError' || name === 'AbortError' ? 'ETIMEDOUT' : 'ERR_NETWORK',
        });
      }
      if (!res.ok) {
        throw Object.assign(new Error(`toncenter v3: HTTP ${res.status}`), { response: { status: res.status } });
      }
      try {
        return (await res.json()) as T;
      } catch {
        throw Object.assign(new Error('toncenter v3: body cut off'), { code: 'ERR_BAD_RESPONSE', response: { status: res.status } });
      }
    },
  };
}

/** Time for one invocation's trade reads, after the token read; keeps the endpoint well inside its time limit. */
export const TRADE_BUDGET_MS = 6000;

/** A TradeSource on toncenter v3 for `network`, through one spaced, retried, time-bounded session. */
export function toncenterTradeSource(network: 'mainnet' | 'testnet'): TradeSource {
  const baseUrl = network === 'testnet' ? 'https://testnet.toncenter.com/api/v3' : 'https://toncenter.com/api/v3';
  const apiKey = process.env.TONCENTER_API_KEY?.trim() || undefined;
  const session: ToncenterSession<V3Client> = toncenterSession(
    (timeout) => v3Client(baseUrl, apiKey, timeout),
    { ...callPolicy(apiKey), budgetMs: TRADE_BUDGET_MS },
  );
  return {
    async transactions(account, startLt, limit) {
      const data = await session.call((c) =>
        c.get<{ transactions?: V3Transaction[] }>('/transactions', [
          ['account', account.toRawString()],
          ['start_lt', startLt.toString()],
          ['limit', String(limit)],
          ['sort', 'asc'],
        ]),
      );
      if (!Array.isArray(data.transactions)) throw new Error('toncenter v3: transactions missing');
      return data.transactions;
    },
    async traces(ids) {
      if (ids.length === 0) return [];
      // toncenter returns 10 traces unless told otherwise; ask for one per id.
      const data = await session.call((c) =>
        c.get<{ traces?: V3Trace[] }>('/traces', [
          ...ids.map((id) => ['trace_id', id] as [string, string]),
          ['limit', String(ids.length)],
        ]),
      );
      return Array.isArray(data.traces) ? data.traces : [];
    },
    async tracesByTx(hashes) {
      if (hashes.length === 0) return [];
      const data = await session.call((c) =>
        c.get<{ traces?: V3Trace[] }>('/traces', [
          ...hashes.map((h) => ['tx_hash', h] as [string, string]),
          ['limit', String(hashes.length)],
        ]),
      );
      return Array.isArray(data.traces) ? data.traces : [];
    },
  };
}

// ── Response view ────────────────────────────────────────────────────────────

/** A trade as the API returns it: the stored trade plus the token supply after it. */
export type TradeView = IndexedTrade & { supplyAfter: string };

/** At most this many trades go out in one answer (the newest); supply is still counted over all of them. */
export const MAX_TRADES_RETURNED = 2000;

/** The trades with running supply, newest MAX_TRADES_RETURNED of them, and whether older ones were cut. */
export function tradeViews(index: TradeIndex): { trades: TradeView[]; truncated: boolean } {
  let supply = 0n;
  const all = index.trades.map((t) => {
    supply += t.isBuy ? BigInt(t.tokens) : -BigInt(t.tokens);
    return { ...t, supplyAfter: supply.toString() };
  });
  const truncated = all.length > MAX_TRADES_RETURNED;
  return { trades: truncated ? all.slice(-MAX_TRADES_RETURNED) : all, truncated };
}
