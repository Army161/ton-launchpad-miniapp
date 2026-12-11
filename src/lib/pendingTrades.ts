/**
 * Trades the wallet accepted but the chain has not shown yet, kept in localStorage so a reload or navigation does not
 * lose them. A trade counts as confirmed by the HOLDER'S OWN jetton balance moving, never by the token's global trade
 * count (another user's trade moves that). Storage may be unavailable: nothing here throws into the UI.
 */

export type PendingTrade = {
  id: string;
  kind: 'buy' | 'sell';
  /** Jetton address, as the pages use it. */
  token: string;
  /** Wallet address string. */
  holder: string;
  /** Decimal bigint. */
  queryId: string;
  /** Holder's jetton balance (nano) before the send. */
  startBalance: string;
  /** Buy: minTokensOut. Sell: tokensIn. Nano. */
  amount: string;
  /** Buy: TON sent. Sell: quoted TON out. Nano. */
  tonAmount: string;
  createdAt: number;
};

export const PENDING_KEY = 'lp_pending_trades_v1';
export const PENDING_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/**
 * Fired on `window` after a trade is saved or removed, so views already mounted in this tab re-read storage (other tabs
 * get the browser's own `storage` event).
 */
export const PENDING_EVENT = 'lp-pending-trades';

const isNano = (v: unknown): v is string => typeof v === 'string' && /^\d+$/.test(v);

function isTrade(v: unknown): v is PendingTrade {
  if (typeof v !== 'object' || v === null) return false;
  const t = v as Record<string, unknown>;
  return (
    typeof t.id === 'string' &&
    (t.kind === 'buy' || t.kind === 'sell') &&
    typeof t.token === 'string' &&
    typeof t.holder === 'string' &&
    isNano(t.queryId) &&
    isNano(t.startBalance) &&
    isNano(t.amount) &&
    isNano(t.tonAmount) &&
    typeof t.createdAt === 'number' &&
    Number.isFinite(t.createdAt)
  );
}

function readAll(): PendingTrade[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter((t): t is PendingTrade => isTrade(t) && now - t.createdAt < PENDING_MAX_AGE_MS);
  } catch {
    return [];
  }
}

/** Returns false when storage is unavailable or full; the in-page state still works for this visit. */
function writeAll(trades: PendingTrade[]): boolean {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(trades));
  } catch {
    return false;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PENDING_EVENT));
  return true;
}

/** A random non-zero 64-bit query id, so each trade can be told apart from the holder's other transfers. */
export function newQueryId(): bigint {
  for (;;) {
    const [hi, lo] = crypto.getRandomValues(new Uint32Array(2));
    const id = (BigInt(hi) << 32n) | BigInt(lo);
    if (id !== 0n) return id;
  }
}

/** Saves the trade for later visits. Returns false when it could not be saved, so the caller watches it in memory. */
export function addPendingTrade(t: PendingTrade): boolean {
  return writeAll([...readAll().filter((x) => x.id !== t.id), t]);
}

export function removePendingTrade(id: string): void {
  writeAll(readAll().filter((x) => x.id !== id));
}

export function listPendingTrades(filter: { token?: string; holder?: string } = {}): PendingTrade[] {
  return readAll().filter(
    (t) => (filter.token === undefined || t.token === filter.token) && (filter.holder === undefined || t.holder === filter.holder),
  );
}

/** Whether a trade belongs to the token and wallet a page is watching now (null: the page is gone or re-keyed). */
export function belongsToView(
  t: Pick<PendingTrade, 'token' | 'holder'>,
  view: { token: string; holder: string } | null,
): boolean {
  return view !== null && view.token === t.token && view.holder === t.holder;
}

/** Buy: the balance rose by at least the minimum out. Sell: it fell by at least the amount sold. */
export function tradeConfirmed(t: PendingTrade, currentBalance: bigint): boolean {
  const amount = BigInt(t.amount);
  if (amount <= 0n) return false;
  const start = BigInt(t.startBalance);
  return t.kind === 'buy' ? currentBalance - start >= amount : start - currentBalance >= amount;
}
