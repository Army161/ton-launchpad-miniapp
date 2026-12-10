import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLaunchpadToken, waitForToken, type TokenLookup } from './launchpadApi';
import {
  addPendingTrade,
  belongsToView,
  listPendingTrades,
  PENDING_MAX_AGE_MS,
  removePendingTrade,
  tradeConfirmed,
  type PendingTrade,
} from './pendingTrades';

type Lookup = Extract<TokenLookup, { status: 'ok' }>;

/** A pending trade this old that the chain still does not show gets a Dismiss. */
export const STALE_AFTER_MS = 10 * 60 * 1000;

/**
 * How long a sell's lower balance must hold before it counts. A sell the curve rejects bounces back to the wallet a few
 * blocks later (seconds), so a reading that stays low this long is a sale, not a burn waiting to be refunded.
 */
export const SELL_SETTLE_MS = 30_000;

/**
 * Pending trades (buys and sells) for this token and holder: loaded from storage on mount, watched against the holder's
 * own balance until confirmed or dismissed. Balance-based confirmation breaks when a buy and a sell are both in flight,
 * so callers block any new trade while `pending` is non-empty. A sell needs the balance drop to hold for SELL_SETTLE_MS: the wallet lowers its
 * balance when the burn runs, and a sell the curve rejects bounces and the wallet gives the balance back
 * (jetton_wallet.tact, bounced<JettonBurnNotification>), so one low reading is not yet a sale.
 */
export function usePendingTrades(
  token: string,
  holder: string | null,
  onConfirmed: (t: PendingTrade, l: Lookup) => void,
) {
  const [pending, setPending] = useState<PendingTrade[]>([]);
  // Re-render now and then while a trade is pending, so the notice turns into the stale one with a Dismiss on time.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (pending.length === 0) return;
    const timer = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, [pending.length]);
  const generation = useRef(0);
  const watching = useRef(new Set<string>());
  // Trades storage refused to save (private mode, full quota): watched from memory until they land, are dismissed or expire.
  const memOnly = useRef(new Set<string>());
  // Trades the user dismissed, kept in memory so a dismissal holds even when storage refuses to remove the trade.
  const dismissed = useRef(new Set<string>());
  // The token and wallet this hook watches right now; null once the page unmounts or the wallet changes.
  const active = useRef<{ token: string; holder: string; gen: number } | null>(null);
  const onDone = useRef(onConfirmed);
  onDone.current = onConfirmed;

  const dismiss = useCallback((id: string) => {
    dismissed.current.add(id);
    memOnly.current.delete(id);
    removePendingTrade(id);
    setPending((p) => p.filter((t) => t.id !== id));
  }, []);

  const watch = useCallback(
    (t: PendingTrade, gen: number) => {
      if (watching.current.has(t.id)) return;
      watching.current.add(t.id);
      setPending((p) => [...p.filter((x) => x.id !== t.id), t]);
      const settle = t.kind === 'sell' ? SELL_SETTLE_MS : 0;
      let lowSince: number | null = null;
      const check = (l: Lookup) => {
        if (l.balance === null || !tradeConfirmed(t, l.balance)) {
          lowSince = null;
          return false;
        }
        lowSince ??= Date.now();
        return Date.now() - lowSince >= settle;
      };
      const stillPending = () =>
        !dismissed.current.has(t.id) &&
        (memOnly.current.has(t.id)
          ? Date.now() - t.createdAt < PENDING_MAX_AGE_MS
          : listPendingTrades({ token, holder: holder ?? undefined }).some((x) => x.id === t.id));
      void (async () => {
        const first = await fetchLaunchpadToken(token, holder);
        let done: Lookup | null = first.status === 'ok' && check(first) ? first : null;
        // Keeps checking until it lands, the user dismisses it, or it expires.
        while (!done && generation.current === gen && stillPending()) {
          done = await waitForToken(token, check, holder);
        }
        watching.current.delete(t.id);
        if (generation.current !== gen) return; // stale loop (unmounted or re-keyed): leave state alone
        // Dismissed while the last read was in flight: let it go quietly, never report it as confirmed.
        if (done && !stillPending()) done = null;
        memOnly.current.delete(t.id);
        if (!done) {
          // Gone from storage (another tab confirmed it), dismissed, or expired. Drop it from state too.
          setPending((p) => p.filter((x) => x.id !== t.id));
          return;
        }
        removePendingTrade(t.id);
        setPending((p) => p.filter((x) => x.id !== t.id));
        onDone.current(t, done);
      })();
    },
    [token, holder],
  );

  useEffect(() => {
    const gen = ++generation.current;
    active.current = holder ? { token, holder, gen } : null;
    watching.current.clear();
    setPending([]);
    if (holder) for (const t of listPendingTrades({ token, holder })) watch(t, gen);
    return () => {
      generation.current++;
      active.current = null;
    };
  }, [token, holder, watch]);

  /**
   * Records a trade the wallet just accepted and starts watching it. The wallet can answer after the user switched
   * wallets or left the page: the trade is still saved for its own wallet, but it is watched (and reported) only by
   * the view it belongs to.
   */
  const track = useCallback(
    (t: PendingTrade) => {
      const saved = addPendingTrade(t);
      const view = active.current;
      if (!view || !belongsToView(t, view)) return;
      if (!saved) memOnly.current.add(t.id);
      watch(t, view.gen);
    },
    [watch],
  );

  return { pending, track, dismiss };
}
