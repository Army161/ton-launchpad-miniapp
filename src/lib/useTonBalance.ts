import { useCallback, useEffect, useState } from 'react';
import { fetchWalletTonBalance } from './tonapi';

/**
 * The connected wallet's TON balance for the "% of spendable TON" chips. `balance` is null while it loads and when it
 * could not be read: an unknown balance is never shown or used as zero.
 */
export function useTonBalance(address: string | null | undefined) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ key: string; balance: bigint | null } | null>(null);
  const key = address ? `${address}#${tick}` : null;

  useEffect(() => {
    if (!address) return;
    let off = false;
    const k = `${address}#${tick}`;
    fetchWalletTonBalance(address).then((balance) => {
      if (!off) setResult({ key: k, balance });
    });
    return () => {
      off = true;
    };
  }, [address, tick]);

  const current = key && result?.key === key ? result : null;
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { balance: current ? current.balance : null, loading: !!key && !current, refresh };
}
