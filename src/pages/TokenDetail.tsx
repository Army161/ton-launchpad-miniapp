import { useState, type CSSProperties } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { BondingCurve } from '../components/BondingCurve';
import { TokenAvatar } from '../components/TokenAvatar';
import { TokenUnavailable } from '../components/TokenUnavailable';
import { Cloth, Crown, Splatter } from '../components/Brand';
import {
  IconArrowDown,
  IconBack,
  IconChart,
  IconExternal,
  IconPeople,
  IconTrend,
  IconWallet,
} from '../components/Icons';
import { useToken } from '../data/tokens';
import { CONFIG, explorerUrl } from '../lib/config';
import { formatTonPrice, formatUsdPrice } from '../lib/format';
import { LINK_LABELS } from '../lib/metadata';
import styles from './TokenDetail.module.css';

export function TokenDetail() {
  const { id = '' } = useParams<{ id: string }>();
  // Create sends a launch here before it is confirmed: keep looking for the token for a while.
  const location = useLocation();
  const launched = (location.state as { launched?: boolean } | null)?.launched === true;
  const { token, status, live, checking, retry } = useToken(id, undefined, { retryNotFound: launched });
  // A creator link the user tapped, waiting for them to confirm leaving the app.
  const [leaving, setLeaving] = useState<string | null>(null);

  if (status === 'loading') {
    return (
      <div className="page page--no-nav">
        <p className="muted" style={{ marginTop: 48, textAlign: 'center' }}>Loading…</p>
      </div>
    );
  }

  if (!token) return <TokenUnavailable status={status} launched={launched} onRetry={retry} />;

  const change24h = token.change24h;
  const priceDelta = change24h == null ? 0 : Number(((token.priceUsd * change24h) / 100).toFixed(2));
  const onCurve = token.source === 'launchpad' && !token.graduated;

  const tonviewerUrl = explorerUrl(token.id);
  const dexscreenerUrl = `https://dexscreener.com/ton/${token.id}`;
  const stonfiUrl = `https://app.ston.fi/swap?ft=${token.id}&tt=TON`;
  // A launchpad token's STON.fi pool exists only once it is opened (migrated); before that any pool is a look-alike.
  const poolOpen = token.source !== 'launchpad' || !!token.migrated;

  return (
    <div className={`page page--no-nav ${styles.page}`}>
      <Cloth corner="right" />
      <Link to="/" className={styles.backBtn} aria-label="Back">
        <IconBack size={22} />
      </Link>

      <div className={styles.tokenHead}>
        <span className={styles.avatarRing}>
          <TokenAvatar emoji={token.emoji} color={token.color} imageUrl={token.imageUrl} size={60} />
        </span>
        <div className={styles.tokenNames}>
          <h1>
            <span className={styles.nameText}>{token.name}</span>
            <Crown size={30} className={styles.nameCrown} />
          </h1>
          <div className={styles.pills}>
            <span className={styles.tickerPill}>${token.ticker}</span>
            {token.graduated && <span className={`${styles.tickerPill} ${styles.gradPill}`}>STON.fi</span>}
          </div>
        </div>
        <Splatter className={styles.headSplatter} />
      </div>

      {!live && !checking && (
        <p className="muted" style={{ fontSize: 12 }} role="status">
          Could not refresh this token, so these numbers may be out of date.{' '}
          <button type="button" className="btn-ghost" style={{ fontSize: 12 }} onClick={retry}>
            Try again
          </button>
        </p>
      )}

      {onCurve && (
        <BondingCurve
          progress={token.curveProgress}
          raised={token.curveRaisedTon}
          target={token.curveTargetTon}
        />
      )}

      <div className={styles.stats}>
        <div className={`card ${styles.stat}`}>
          <div className={styles.statIcon}>
            <IconTrend size={13} />
          </div>
          <span className={styles.statLabel}>Price</span>
          <strong>
            {token.priceUsd > 0 ? formatUsdPrice(token.priceUsd) : formatTonPrice(token.priceTon)}
          </strong>
          <span className={styles.statDelta}>
            {change24h == null ? '—' : `${priceDelta >= 0 ? '+' : '-'}$${Math.abs(priceDelta).toFixed(2)} (${change24h >= 0 ? '+' : ''}${change24h.toFixed(2)}%)`}
          </span>
        </div>
        <div className={`card ${styles.stat}`}>
          <div className={styles.statIcon}>
            <IconChart size={13} />
          </div>
          <span className={styles.statLabel}>Market Cap</span>
          <strong>{token.marketCapTon > 0 ? `${Math.round(token.marketCapTon).toLocaleString()} TON` : '—'}</strong>
          <span className={styles.statSub}>
            {`Graduation: ${CONFIG.graduationTarget.toLocaleString('en-US')} TON`}
          </span>
        </div>
        <div className={`card ${styles.stat}`}>
          <div className={styles.statIcon}>
            <IconPeople size={13} />
          </div>
          <span className={styles.statLabel}>Trades</span>
          <strong>{token.tradeCount != null ? token.tradeCount.toLocaleString() : '—'}</strong>
          <span className={styles.statSub}>{`Fee: ${CONFIG.tradeFeePercent}%`}</span>
        </div>
      </div>

      <section className={styles.about}>
        <h2 className="section-title">About</h2>
        {token.description && <p>{token.description}</p>}
        <div className={styles.links}>
          <a href={tonviewerUrl} target="_blank" rel="noopener noreferrer" className={styles.linkPill}>
            Tonviewer <IconExternal size={14} />
          </a>
          <a href={dexscreenerUrl} target="_blank" rel="noopener noreferrer" className={styles.linkPill}>
            DexScreener <IconExternal size={14} />
          </a>
          {token.graduated && poolOpen && (
            <a href={stonfiUrl} target="_blank" rel="noopener noreferrer" className={styles.linkPill}>
              STON.fi Swap <IconExternal size={14} />
            </a>
          )}
        </div>
      </section>

      {token.links && token.links.length > 0 && (
        <section aria-label="Project links" className={styles.about}>
          <h2 className="section-title">Links</h2>
          <div className={styles.links}>
            {token.links.map(({ key, url }) => (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                className={styles.linkPill}
                onClick={(e) => {
                  e.preventDefault();
                  setLeaving(url);
                }}
              >
                {LINK_LABELS[key].label} <IconExternal size={14} />
              </a>
            ))}
          </div>
          <span className={styles.linksNote}>Links are added by the creator and are not checked by TON Launchpad.</span>
        </section>
      )}

      {leaving && (
        <div role="dialog" aria-modal="true" aria-label="Leaving TON Launchpad" style={LEAVE_OVERLAY} onClick={() => setLeaving(null)}>
          <div style={LEAVE_BOX} onClick={(e) => e.stopPropagation()}>
            <strong>You are leaving TON Launchpad</strong>
            <p className="muted" style={{ margin: '8px 0' }}>This link was added by the token's creator and is not checked by us. Never enter your recovery phrase or connect your wallet on a site you don't trust.</p>
            <p style={{ wordBreak: 'break-all', margin: '8px 0' }}><strong>{linkHost(leaving)}</strong></p>
            <p className="muted" style={{ wordBreak: 'break-all', fontSize: 12, margin: '0 0 12px' }}>{leaving}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={() => setLeaving(null)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={() => { openExternal(leaving); setLeaving(null); }}>Open link</button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.actions}>
        {onCurve ? (
          <>
            <Link to={`/buy/${token.id}`} className={`btn-primary ${styles.actionBtn}`}>
              <IconWallet size={18} />
              Buy ${token.ticker}
            </Link>
            <Link to={`/sell/${token.id}`} className={`btn-secondary ${styles.actionBtn}`}>
              <IconArrowDown size={18} />
              Sell ${token.ticker}
            </Link>
          </>
        ) : poolOpen ? (
          <a href={stonfiUrl} target="_blank" rel="noopener noreferrer" className={`btn-primary ${styles.actionBtn}`}>
            <IconWallet size={18} />
            {token.source === 'launchpad' && token.graduated ? 'Graduated · trade on STON.fi' : 'Trade on STON.fi'}
          </a>
        ) : (
          <p className="muted" role="status">Graduated. The STON.fi pool is not open yet. Don't buy look-alike pools — wait until it opens here.</p>
        )}
      </div>
    </div>
  );
}

const LEAVE_OVERLAY: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
  zIndex: 1000,
};
const LEAVE_BOX: CSSProperties = { background: '#0B1220', border: '1px solid #1E2A3D', borderRadius: 16, padding: 20, maxWidth: 420, width: '100%' };

function linkHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/** Telegram opens external links in the system browser; elsewhere a new tab without access back to this page. */
function openExternal(url: string): void {
  const tg = window.Telegram?.WebApp;
  if (tg?.openLink) tg.openLink(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}
