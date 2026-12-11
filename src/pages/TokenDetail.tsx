import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Address } from '@ton/core';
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
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { useToken, type Token } from '../data/tokens';
import { buildMigrateBody, MIGRATE_VALUE } from '../lib/contracts';
import { CONFIG, explorerUrl, friendlyAddress } from '../lib/config';
import { formatTonPrice, formatUsdPrice } from '../lib/format';
import { waitForToken } from '../lib/launchpadApi';
import { LINK_LABELS } from '../lib/metadata';
import styles from './TokenDetail.module.css';

export function TokenDetail() {
  const { id = '' } = useParams<{ id: string }>();
  // Create sends a launch here before it is confirmed: keep looking for the token for a while.
  const location = useLocation();
  const launched = (location.state as { launched?: boolean } | null)?.launched === true;
  const { token, status, live, checking, retry, apply } = useToken(id, undefined, { retryNotFound: launched });
  // A creator link the user tapped, waiting for them to confirm leaving the app.
  const [leaving, setLeaving] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Keyboard safety for the dialog: focus moves in on open, Escape closes, focus returns on close.
  useEffect(() => {
    if (!leaving) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLeaving(null); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus();
    };
  }, [leaving !== null]); // eslint-disable-line react-hooks/exhaustive-deps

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
              // A button, not a link: middle-click or "open in new tab" must not skip the notice (SECURITY #42).
              <button key={key} type="button" className={styles.linkPill} onClick={() => setLeaving(url)}>
                {LINK_LABELS[key].label} <IconExternal size={14} />
              </button>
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
              <button type="button" ref={cancelRef} className="btn-secondary" onClick={() => setLeaving(null)}>Cancel</button>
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
          <FinishGraduation token={token} onDone={apply} />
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

/**
 * The live factory's tokens stop at "graduated": the pool opens only when someone sends Migrate. Anyone can, from any
 * wallet; the contract pays the DEX gas from the reserve and returns the unused TON. Until then any STON.fi pool for the
 * token is a look-alike (SECURITY #41), so this replaces the STON.fi link.
 */
function FinishGraduation({
  token,
  onDone,
}: {
  token: Token;
  onDone: (l: NonNullable<Awaited<ReturnType<typeof waitForToken>>>) => void;
}) {
  const { connected, connect, sendTransaction } = useWallet();
  const { showToast } = useToast();
  const [phase, setPhase] = useState<'idle' | 'signing' | 'confirming'>('idle');

  async function send() {
    if (!connected) {
      connect();
      return;
    }
    setPhase('signing');
    try {
      await sendTransaction({
        to: friendlyAddress(Address.parse(token.id)),
        amount: MIGRATE_VALUE.toString(),
        payload: buildMigrateBody().toBoc().toString('base64'),
      });
    } catch (err) {
      setPhase('idle');
      showToast(err instanceof Error && /reject|cancel/i.test(err.message) ? 'Transaction cancelled' : 'Wallet did not send the transaction');
      return;
    }
    setPhase('confirming');
    const done = await waitForToken(token.id, (l) => l.token.migrated);
    setPhase('idle');
    if (done) {
      showToast('Pool creation sent. It can take a few minutes to show on STON.fi.');
      onDone(done);
    } else {
      showToast('Not confirmed yet. Check your wallet history before trying again.');
    }
  }

  return (
    <div className="card" role="status" style={{ display: 'grid', gap: 8 }}>
      <strong>Graduated. One step left: open the STON.fi pool</strong>
      <span className="muted" style={{ fontSize: 13 }}>
        Anyone can do this. The contract moves the raised TON and the remaining supply into a STON.fi pool and burns the
        LP. You only pay the network fee ({Number(MIGRATE_VALUE) / 1e9} TON, unused part refunded). Until the pool opens
        here, any STON.fi pool for this token is a look-alike.
      </span>
      <button type="button" className="btn-primary" onClick={send} disabled={phase !== 'idle'}>
        {phase === 'signing' ? 'Confirm in your wallet…' : phase === 'confirming' ? 'Waiting for confirmation…' : connected ? 'Open the STON.fi pool' : 'Connect wallet'}
      </button>
    </div>
  );
}
