import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { formatUnits } from '../lib/contracts';
import type { TokenCardData } from '../lib/tokenCards';
import { toggleWatch, watchedTokens, watchToast } from '../lib/watchlist';
import { IconBookmark } from './Icons';
import { TokenAvatar } from './TokenAvatar';
import styles from './TokenCard.module.css';

export type { TokenCardData } from '../lib/tokenCards';

/** The token row of Discover, Explore and the Watchlist: the card opens the token, the bookmark saves it. */
export function TokenCard({ token }: { token: TokenCardData }) {
  const saved = watchedTokens.use().some((t) => t.id === token.id);
  const { showToast } = useToast();
  const label = token.ticker ? `$${token.ticker}` : token.name;
  const onBookmark = () => {
    const result = toggleWatch({ id: token.id, name: token.name, ticker: token.ticker, imageUrl: token.imageUrl || undefined });
    showToast(watchToast(result, label));
  };
  const pct = token.progress == null ? null : Math.min(100, Math.max(0, token.progress));
  const pctText = pct == null ? '' : pct > 0 && pct < 1 ? '<1' : pct.toFixed(0);
  const pctSpoken = pct == null ? '' : pct > 0 && pct < 1 ? 'less than 1' : pct.toFixed(0);
  return (
    <article className={`panel ${styles.card}`}>
      <Link to={`/token/${token.id}`} className={styles.link}>
        <span className={styles.top}>
          <TokenAvatar label={token.ticker || token.name} imageUrl={token.imageUrl || undefined} size={46} />
          <span className={styles.names}>
            <strong className={styles.name}>{token.name}</strong>
            {token.ticker && <span className={styles.ticker}>${token.ticker}</span>}
            <span className={styles.status}>{token.status}</span>
          </span>
        </span>
        {pct != null && token.raised != null && token.target != null ? (
          <span className={styles.progress}>
            <span className={styles.progressRow}>
              <span className="num">
                {token.raisedAtLeast ? '≥ ' : ''}
                {formatUnits(token.raised, 9, 2)} / {(token.target / 1_000_000_000n).toLocaleString('en-US')} TON
              </span>
              <span className={`num ${styles.pct}`}>{pctText}%</span>
            </span>
            <span className="bar" role="img" aria-label={`Bonding curve ${pctSpoken} percent complete`}>
              <span style={{ width: `${pct}%` }} />
            </span>
          </span>
        ) : token.aside ? (
          <span className={`${styles.progressRow} ${styles.aside}`}>{token.aside}</span>
        ) : null}
      </Link>
      <button
        type="button"
        className={styles.bookmark}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${label} from your watchlist` : `Add ${label} to your watchlist`}
        onClick={onBookmark}
      >
        <IconBookmark size={22} filled={saved} />
      </button>
    </article>
  );
}

/** A token card while the list loads: the same shape, no data. */
export function TokenCardSkeleton() {
  return <div className={`panel ${styles.skeleton} loading-pulse`} aria-hidden />;
}
