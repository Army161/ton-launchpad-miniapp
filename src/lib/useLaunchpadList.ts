import { useEffect, useState } from 'react';
import { launchpadToToken, registerLiveTokens } from '../data/tokens';
import { fetchLaunchpadTokens, type TokenView } from './launchpadApi';

/** After a failed load the list is fetched once more on its own, this much later; then the page offers Try again. */
export const LIST_RETRY_MS = 5000;

export type LaunchpadList = {
  tokens: TokenView[];
  /** 'error': the list could not be loaded, which must never read as "no tokens yet". 'partial': some were left out. */
  state: 'loading' | 'ok' | 'partial' | 'error';
  retry: () => void;
};

/** The launchpad's tokens from /api/tokens, registered for the token, buy and sell pages. */
export function useLaunchpadList(): LaunchpadList {
  const [tokens, setTokens] = useState<TokenView[]>([]);
  const [state, setState] = useState<LaunchpadList['state']>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setState('loading');
    fetchLaunchpadTokens().then((list) => {
      if (cancelled) return;
      if (list.status === 'error' || (list.partial && list.tokens.length === 0)) {
        setTokens([]);
        setState('error');
        if (attempt === 0) timer = setTimeout(() => setAttempt(1), LIST_RETRY_MS);
        return;
      }
      registerLiveTokens(list.tokens.map(launchpadToToken));
      setTokens(list.tokens);
      setState(list.partial ? 'partial' : 'ok');
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [attempt]);

  return { tokens, state, retry: () => setAttempt((n) => n + 1) };
}
