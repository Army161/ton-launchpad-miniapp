import { useEffect, useState } from 'react';
import { listPendingTrades, PENDING_EVENT, PENDING_KEY, PENDING_MAX_AGE_MS, type PendingTrade } from './pendingTrades';

/** The wallet's saved pending trades, newest first, kept current when a trade is saved or cleared in any tab. */
export function usePendingList(holder: string | null): PendingTrade[] {
  const [trades, setTrades] = useState<PendingTrade[]>(() => (holder ? listPendingTrades({ holder }) : []));
  useEffect(() => {
    const read = () => setTrades(holder ? listPendingTrades({ holder }).sort((a, b) => b.createdAt - a.createdAt) : []);
    read();
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === PENDING_KEY) read();
    };
    window.addEventListener(PENDING_EVENT, read);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(PENDING_EVENT, read);
      window.removeEventListener('storage', onStorage);
    };
  }, [holder]);
  // Trades drop out after PENDING_MAX_AGE_MS; re-read when the oldest one expires so an open page does not keep it.
  useEffect(() => {
    if (!holder || trades.length === 0) return;
    const nextExpiry = Math.min(...trades.map((t) => t.createdAt + PENDING_MAX_AGE_MS));
    const timer = setTimeout(
      () => setTrades(listPendingTrades({ holder }).sort((a, b) => b.createdAt - a.createdAt)),
      Math.max(0, nextExpiry - Date.now()) + 1000,
    );
    return () => clearTimeout(timer);
  }, [holder, trades]);
  return trades;
}
