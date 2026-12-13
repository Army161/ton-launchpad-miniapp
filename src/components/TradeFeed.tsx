import { useState } from 'react';
import { IconExternal } from './Icons';
import { CONFIG, walletDisplayAddress } from '../lib/config';
import { formatNano, timeAgo, txExplorerUrl, type TradeRow } from '../lib/tradeHistory';
import styles from './TradeFeed.module.css';

/** Rows shown at first, and added per "Show more". */
export const FEED_PAGE = 50;

/** The token's curve trades, newest first, each linked to its transaction on Tonviewer. */
export function TradeFeed({ trades, symbol, now }: { trades: TradeRow[]; symbol: string; now: number }) {
  const [shown, setShown] = useState(FEED_PAGE);
  const newest = trades.slice().reverse();
  const rows = newest.slice(0, shown);
  return (
    <div className={styles.feed}>
      <ol className={styles.list} aria-label="Trades, newest first">
        {rows.map((t) => (
          <li key={`${t.hash}:${t.lt}`} className={styles.row}>
            <span className={`${styles.side} ${t.isBuy ? styles.buy : styles.sell}`}>{t.isBuy ? 'Buy' : 'Sell'}</span>
            <span className={styles.amounts}>
              <strong className="num">{formatNano(t.ton)} TON</strong>
              <span className="num">{formatNano(t.tokens, 2)} {symbol}</span>
            </span>
            <span className={styles.meta}>
              <span className={styles.trader}>{short(walletDisplayAddress(t.trader))}</span>
              <span>
                {t.status !== 'settled' && (
                  <span className={`${styles.badge} ${t.status === 'failed' ? styles.failed : ''}`}>
                    {t.status === 'failed' ? 'Failed' : 'Pending'}
                  </span>
                )}
                <time dateTime={new Date(t.at * 1000).toISOString()}>{timeAgo(t.at, now)}</time>
              </span>
            </span>
            <a
              className={styles.tx}
              href={txExplorerUrl(t.hash, CONFIG.network)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${t.isBuy ? 'Buy' : 'Sell'} of ${formatNano(t.ton)} TON on Tonviewer`}
            >
              <IconExternal size={14} />
            </a>
          </li>
        ))}
      </ol>
      {newest.length > shown && (
        <button type="button" className="btn-secondary btn-sm" onClick={() => setShown((n) => n + FEED_PAGE)}>
          Show more ({(newest.length - shown).toLocaleString('en-US')} older)
        </button>
      )}
    </div>
  );
}

function short(a: string): string {
  return a.length > 14 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}
