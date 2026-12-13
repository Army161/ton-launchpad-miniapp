import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTrades } from './launchpadApi';
import type { TradeHistory } from './tradeHistory';

/** While the API is still reading a token's history, ask again this often. */
export const CATCH_UP_MS = 8_000;
/** Once the history is complete, look for new trades this often while the page is visible. */
export const REFRESH_MS = 20_000;
/** A failed read is retried this many times in a row (CATCH_UP_MS apart) before the page offers Try again. */
export const ERROR_LIMIT = 5;

export type TradesState =
  | { status: 'loading' }
  /** `stale`: the latest refresh failed, so this is the last history read. */
  | { status: 'ok'; history: TradeHistory; stale: boolean }
  | { status: 'not-found' }
  | { status: 'error' };

/**
 * A launchpad token's indexed trades (ADR-015). Read on mount, again whenever the minter's trade count changes, then
 * every CATCH_UP_MS while the API is still catching up and every REFRESH_MS once it is complete. Nothing is fetched
 * while the page is hidden, and a failure keeps the last history it had. Only the latest request updates the state,
 * and another token starts from loading, never from the previous token's trades. `enabled: false` (not a launchpad
 * token) fetches nothing.
 */
export function useTrades(address: string, enabled: boolean, tradeCount?: number | null) {
  const [state, setState] = useState<{ address: string; value: TradesState }>({ address, value: { status: 'loading' } });
  const [errors, setErrors] = useState(0);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  const seq = useRef(0);
  const value: TradesState = state.address === address ? state.value : { status: 'loading' };

  const load = useCallback(async () => {
    const n = ++seq.current;
    const r = await fetchTrades(address);
    if (n !== seq.current) return;
    if (r.status === 'ok') {
      const { status: _ok, ...history } = r;
      setErrors(0);
      setState({ address, value: { status: 'ok', history, stale: false } });
      return;
    }
    setErrors((e) => e + 1);
    setState((s) => {
      const prev = s.address === address ? s.value : null;
      // A failed refresh keeps the trades already shown; only a token with nothing shown yet reads as an error.
      if (prev?.status === 'ok' && r.status === 'error') return { address, value: { ...prev, stale: true } };
      return { address, value: r };
    });
  }, [address]);

  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  // First read, and again when the minter counts a new trade or the page becomes visible again.
  useEffect(() => {
    if (!enabled || !visible) return;
    setErrors(0);
    void load();
  }, [enabled, visible, load, tradeCount]);

  const complete = value.status === 'ok' && value.history.complete && !value.stale;
  const failing = value.status === 'error' || (value.status === 'ok' && value.stale);
  useEffect(() => {
    if (!enabled || !visible || value.status === 'not-found' || value.status === 'loading') return;
    if (failing && errors >= ERROR_LIMIT) return;
    const timer = setTimeout(() => void load(), complete ? REFRESH_MS : CATCH_UP_MS);
    return () => clearTimeout(timer);
  }, [enabled, visible, value, complete, failing, errors, load]);

  const retry = useCallback(() => {
    setErrors(0);
    void load();
  }, [load]);

  return { state: value, retry };
}
