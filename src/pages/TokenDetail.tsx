import { useState } from 'react';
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
          {token.graduated && (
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
              <a key={key} href={url} target="_blank" rel="noopener noreferrer nofollow ugc" className={styles.linkPill}>
                {LINK_LABELS[key].label} <IconExternal size={14} />
              </a>
            ))}
          </div>
          <span className={styles.linksNote}>Links are added by the creator and are not checked by TON Launchpad.</span>
        </section>
      )}

      {token.source === 'launchpad' && token.graduated && token.migrated === false && (
        <FinishGraduation token={token} onDone={apply} />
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
        ) : (
          <a href={stonfiUrl} target="_blank" rel="noopener noreferrer" className={`btn-primary ${styles.actionBtn}`}>
            <IconWallet size={18} />
            {token.source === 'launchpad' && token.graduated ? 'Graduated · trade on STON.fi' : 'Trade on STON.fi'}
          </a>
        )}
      </div>
    </div>
  );
}

/**
 * Tokens from the first mainnet factory stop at "graduated": their liquidity moves to STON.fi only when someone sends
 * Migrate. Anyone can, from any wallet; the contract pays the DEX gas from the reserve and returns the unused TON.
 * Tokens from the current factory migrate on the graduating buy itself (ADR-014) and never show this.
 */
function FinishGraduation({ token, onDone }: { token: Token; onDone: (l: NonNullable<Awaited<ReturnType<typeof waitForToken>>>) => void }) {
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
      showToast('Migration sent. STON.fi is creating the pool; it can take a minute to appear there.');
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
        LP. You only pay the network fee ({Number(MIGRATE_VALUE) / 1e9} TON, unused part refunded).
      </span>
      <button type="button" className="btn-primary" onClick={send} disabled={phase !== 'idle'}>
        {phase === 'signing' ? 'Confirm in your wallet…' : phase === 'confirming' ? 'Waiting for confirmation…' : connected ? 'Open the STON.fi pool' : 'Connect wallet'}
      </button>
    </div>
  );
}
