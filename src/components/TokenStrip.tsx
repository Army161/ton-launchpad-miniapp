import { useToast } from '../context/ToastContext';
import type { Token } from '../data/tokens';
import { toggleWatch, watchedTokens, watchToast } from '../lib/watchlist';
import { IconBookmark } from './Icons';
import { TokenAvatar } from './TokenAvatar';
import styles from './TokenStrip.module.css';

/** Where a token trades now, from its real state: the curve, waiting for its pool, or STON.fi. */
export function tokenStage(token: Token): { label: string; tone: '' | 'ok' | 'warn' | 'muted' } {
  if (token.source !== 'launchpad') return { label: 'STON.fi', tone: 'muted' };
  if (!token.graduated) return { label: 'On curve', tone: '' };
  if (!token.migrated) return { label: 'Pool pending', tone: 'warn' };
  // `migrated` means the contract sent the pool creation, not that STON.fi accepted it (SECURITY.md #41).
  return { label: 'Pool sent', tone: 'muted' };
}

/** The token row at the top of the Token Terminal and Quick Trade: avatar, names, stage and the watchlist bookmark. */
export function TokenStrip({ token, showStage = true }: { token: Token; showStage?: boolean }) {
  const saved = watchedTokens.use().some((t) => t.id === token.id);
  const { showToast } = useToast();
  const stage = tokenStage(token);
  const label = `$${token.ticker}`;
  const onBookmark = () => {
    const result = toggleWatch({ id: token.id, name: token.name, ticker: token.ticker, imageUrl: token.imageUrl });
    showToast(watchToast(result, label));
  };
  return (
    <div className={`panel ${styles.strip}`}>
      <TokenAvatar label={token.ticker || token.name} imageUrl={token.imageUrl} size={44} />
      <div className={styles.names}>
        <strong className={styles.name}>{token.name}</strong>
        <span className={styles.ticker}>{label}</span>
      </div>
      {showStage && <span className={`pill ${stage.tone ? `pill--${stage.tone}` : ''}`}>{stage.label}</span>}
      <button
        type="button"
        className={styles.bookmark}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${label} from your watchlist` : `Add ${label} to your watchlist`}
        onClick={onBookmark}
      >
        <IconBookmark size={22} filled={saved} />
      </button>
    </div>
  );
}
