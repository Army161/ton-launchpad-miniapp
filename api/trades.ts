import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Address } from '@ton/core';
import { chainSession, friendlyAddress, readLaunchpadToken, serverFactory, serverNetwork } from './_lib/chain.js';
import { chainUnavailable, serverError } from './_lib/http.js';
import { ChainUnavailableError } from './_lib/toncenter.js';
import { blobTradeStore, type TradeStore } from './_lib/tradeStore.js';
import { toncenterTradeSource, tradeViews, updateIndex, type TradeSource, type TradeView } from './_lib/trades.js';

function parseAddress(value: unknown): Address | null {
  if (typeof value !== 'string' || value.length > 100) return null;
  try {
    return Address.parse(value);
  } catch {
    return null;
  }
}

export type TradesResponse = {
  trades: TradeView[];
  /** Unix seconds of the token's launch; null when that transaction could not be read yet. */
  launchedAt: number | null;
  /** The token's live trade count on chain. */
  tradeCount: number;
  /** False while the index is still catching up with the chain; ask again shortly. */
  complete: boolean;
  /** True when older trades were left out of `trades` (supply still counts them). */
  truncated: boolean;
};

const store: TradeStore = blobTradeStore();
/** One indexing run per token at a time on this instance; concurrent requests share its result. */
const inFlight = new Map<string, Promise<IndexResult>>();

/** One indexing run's answer; `indexed` is how many trades the index holds, so each request can judge it. */
type IndexResult = Omit<TradesResponse, 'tradeCount'> & { indexed: number };

async function indexToken(
  address: Address,
  liveTradeCount: number,
  deps: { store: TradeStore; source: TradeSource; network: string },
): Promise<IndexResult> {
  const stored = await deps.store.load(address, deps.network);
  const run = await updateIndex(stored.index, address, liveTradeCount, deps.source, friendlyAddress);
  if (run.changed) await deps.store.save({ ...stored, index: run.index }, deps.network);
  const { trades, truncated } = tradeViews(run.index);
  return { trades, launchedAt: run.index.launchedAt, complete: run.complete, truncated, indexed: run.index.trades.length };
}

/** Exposed for tests: the handler with its store and toncenter source swapped. */
export function tradesHandler(deps: { store: TradeStore; source: () => TradeSource }) {
  return async function handler(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const factory = serverFactory();
    if (!factory) return res.status(503).json({ error: 'Factory not configured' });

    const address = parseAddress(req.query.address);
    if (!address) return res.status(400).json({ error: 'Invalid token address' });

    try {
      const token = await readLaunchpadToken(address, factory, chainSession());
      if (!token) return res.status(404).json({ error: 'Not a launchpad token' });

      const key = address.toRawString();
      let pending = inFlight.get(key);
      if (!pending) {
        pending = indexToken(address, token.tradeCount, {
          store: deps.store,
          source: deps.source(),
          network: serverNetwork(),
        }).finally(() => inFlight.delete(key));
        inFlight.set(key, pending);
      }
      const { indexed, ...result } = await pending;
      // A request that joined a run started for a smaller trade count is complete only if the run's index covers
      // the trade count this request read.
      const body: TradesResponse = {
        ...result,
        complete: result.complete && indexed >= token.tradeCount,
        tradeCount: token.tradeCount,
      };

      // A caught-up answer may be shared for a few seconds; one still catching up is not cached, so the next
      // request carries the backfill on.
      res.setHeader(
        'Cache-Control',
        body.complete ? 'public, max-age=0, s-maxage=5, stale-while-revalidate=25' : 'no-store',
      );
      return res.status(200).json(body);
    } catch (err) {
      if (err instanceof ChainUnavailableError) return chainUnavailable(res, 'trades', err);
      return serverError(res, 'trades', err);
    }
  };
}

/**
 * GET /api/trades?address=<token>: the token's indexed curve trades (oldest first, each with the supply after it),
 * read from the minter's TradeEvents and settled by trace. 404 when the chain says this is not one of our tokens;
 * 503 (Retry-After) when the token itself could not be read. When only part of the history could be read in time,
 * the answer has what was read and `complete: false`.
 */
export default tradesHandler({ store, source: () => toncenterTradeSource(serverNetwork()) });
