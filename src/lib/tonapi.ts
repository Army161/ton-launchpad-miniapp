import { CONFIG } from './config';

export type JettonBalance = {
  address: string;
  symbol: string;
  name: string;
  balance: string;
  decimals: number;
  image?: string;
};

/** Jetton balances for the My Tokens page (public TonAPI, no key in the browser). */
/** The wallet's jetton balances, or null when TonAPI could not be read (null is unknown, never an empty wallet). */
export async function fetchWalletJettons(walletAddress: string): Promise<JettonBalance[] | null> {
  try {
    const url = `${CONFIG.tonApiBase}/v2/accounts/${encodeURIComponent(walletAddress)}/jettons`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      balances?: Array<{
        jetton: { address: string; symbol?: string; name?: string; image?: string; decimals?: number };
        balance: string;
      }>;
    };
    return (data.balances ?? []).map((b) => ({
      address: b.jetton.address,
      symbol: b.jetton.symbol ?? '???',
      name: b.jetton.name ?? b.jetton.symbol ?? 'Unknown',
      balance: b.balance,
      decimals: b.jetton.decimals ?? 9,
      image: b.jetton.image,
    }));
  } catch {
    return null;
  }
}

const BALANCE_TIMEOUT_MS = 10_000;

/** The wallet's TON balance in nanoTON, or null when it could not be read (null is unknown, never zero). */
export async function fetchWalletTonBalance(
  walletAddress: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = BALANCE_TIMEOUT_MS,
): Promise<bigint | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `${CONFIG.tonApiBase}/v2/accounts/${encodeURIComponent(walletAddress)}`;
    // The timeout covers the body read too: a stalled response must not leave the balance loading forever.
    const read = (async () => {
      const res = await fetchFn(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!res.ok) return null;
      return (await res.json()) as { balance?: unknown };
    })();
    const aborted = new Promise<null>((resolve) => controller.signal.addEventListener('abort', () => resolve(null)));
    const data = await Promise.race([read, aborted]);
    if (!data) return null;
    if (typeof data.balance === 'number' && Number.isSafeInteger(data.balance) && data.balance >= 0) return BigInt(data.balance);
    if (typeof data.balance === 'string' && /^\d+$/.test(data.balance)) return BigInt(data.balance);
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
