import { useToast } from '../context/ToastContext';
import type { Token } from '../data/tokens';
import { toggleWatch, watchedTokens } from '../lib/watchlist';
import { IconBookmark } from './Icons';
import { TokenAvatar } from './TokenAvatar';
import styles from './TokenStrip.module.css';

/** Where a token trades now, from its real state: the curve, waiting for its pool, or STON.fi. */
export function tokenStage(token: Token): { label: string; tone: '' | 'ok' | 'warn' | 'muted' } {
  if (token.source !== 'launchpad') return { label: 'STON.fi', tone: 'muted' };
  if (!token.graduated) return { label: 'On curve', tone: '' };
  if (!token.migrated) return { label: 'Pool pending', tone: 'warn' };
  return { label: 'Pool open', tone: 'ok' };
}

/** The token row at the top of the Token Terminal and Quick Trade: avatar, names, stage and the watchlist bookmark. */
export function TokenStrip({ token, showStage = true }: { token: Token; showStage?: boolean }) {
  const saved = watchedTokens.use().some((t) => t.id === token.id);
  const { showToast } = useToast();
  const stage = tokenStage(token);
  const label = `$${token.ticker}`;
  const onBookmark = () => {
    const result = toggleWatch({ id: token.id, name: token.name, ticker: token.ticker, imageUrl: token.imageUrl });
    if (result === null) showToast('This device would not save your watchlist.');
    else showToast(result ? `${label} added to your watchlist` : `${label} removed from your watchlist`);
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
