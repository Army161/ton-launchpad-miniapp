import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Address } from '@ton/core';
import { IconBack, IconCheck, IconInfo, IconShield } from '../components/Icons';
import { Cloth, Drips } from '../components/Brand';
import { TokenAvatar } from '../components/TokenAvatar';
import { TokenUnavailable } from '../components/TokenUnavailable';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { useToken } from '../data/tokens';
import {
  buildBuyBody,
  BUY_GAS,
  formatTokens,
  formatTon,
  MIN_TRADE,
  parseAmount,
  quoteBuy,
  withSlippage,
} from '../lib/contracts';
import { CONFIG, friendlyAddress, walletDisplayAddress } from '../lib/config';
import { newQueryId } from '../lib/pendingTrades';
import { getReferrer } from '../lib/referral';
import { STALE_AFTER_MS, usePendingTrades } from '../lib/usePendingTrades';
import styles from './Buy.module.css';

type Phase = 'idle' | 'signing';

export function Buy() {
  const { id = '' } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const { connected, connect, sendTransaction, address } = useWallet();
  const { token, balance, status, live, checking, retry, apply } = useToken(id, address);
  const [amount, setAmount] = useState('1');
  const [phase, setPhase] = useState<Phase>('idle');
  // A buy not yet seen on-chain is kept in storage and watched, so a reload or navigation does not lose it.
  const { pending, track, dismiss } = usePendingTrades(id, address, (t, l) => {
    if (t.kind !== 'buy') return apply(l); // a sell started elsewhere confirmed: just refresh
    const got = l.balance !== null ? l.balance - BigInt(t.startBalance) : BigInt(t.amount);
    showToast(`Bought ~${formatTokens(got)} ${l.token.symbol || 'tokens'}`);
    apply(l);
  }, apply);

  const tonIn = parseAmount(amount);
  // ADR-008: the referrer from the link that opened the app, never the buyer.
  const referrer = getReferrer(address);
  const inputError =
    tonIn === null ? 'Enter a number like 1.5' : tonIn < MIN_TRADE ? `Minimum buy is ${formatTon(MIN_TRADE)} TON` : null;
  const quote = token?.reserves && tonIn && !inputError ? quoteBuy(tonIn, token.reserves) : null;

  async function confirm() {
    if (!token || !quote || tonIn === null) return;
    if (!connected) {
      connect();
      return;
    }
    // The quote, the minimum and the confirmation baseline must come from a live read, never from an older copy.
    if (!live) return;
    if (!address) {
      showToast('Could not read your balance. Try again');
      return;
    }
    if (balance === null) {
      showToast('Could not read your balance. Checking again…');
      retry();
      return;
    }
    const minOut = withSlippage(quote.tokensOut);
    const queryId = newQueryId();
    setPhase('signing');
    try {
      await sendTransaction({
        to: friendlyAddress(Address.parse(token.id)),
        amount: (tonIn + BUY_GAS).toString(),
        payload: buildBuyBody(tonIn, minOut, queryId, referrer).toBoc().toString('base64'),
      });
    } catch (err) {
      setPhase('idle');
      showToast(err instanceof Error && /reject|cancel/i.test(err.message) ? 'Transaction cancelled' : 'Wallet did not send the transaction');
      return;
    }
    setPhase('idle');
    track({
      id: `${address}:${queryId}`,
      kind: 'buy',
      token: id,
      holder: address,
      queryId: queryId.toString(),
      startBalance: balance.toString(),
      amount: minOut.toString(),
      tonAmount: tonIn.toString(),
      createdAt: Date.now(),
    });
  }

  if (status === 'loading') {
    return <div className="page page--no-nav"><p className="muted" style={{ marginTop: 48, textAlign: 'center' }}>Loading…</p></div>;
  }
  if (!token) return <TokenUnavailable status={status} onRetry={retry} />;
  if (token.source === 'launchpad' && token.graduated && !token.migrated) {
    return (
      <div className="page page--no-nav">
        <Link to={`/token/${token.id}`} className="btn-ghost"><IconBack /> Back</Link>
        <p style={{ marginTop: 24 }} className="muted">This token reached its 1,500 TON goal. Curve trading is closed and its STON.fi pool is not open yet. Don't buy look-alike pools — wait until the pool is open.</p>
      </div>
    );
  }
  if (token.source !== 'launchpad' || token.graduated) {
    return (
      <div className="page page--no-nav">
        <Link to={`/token/${token.id}`} className="btn-ghost"><IconBack /> Back</Link>
        <p style={{ marginTop: 24 }} className="muted">This token trades on STON.fi now.</p>
        <a className="btn-primary" href={`https://app.ston.fi/swap?ft=TON&tt=${token.id}`} target="_blank" rel="noopener noreferrer">Open STON.fi</a>
      </div>
    );
  }

  const busy = phase !== 'idle';
  return (
    <div className={`page page--no-nav ${styles.page}`}>
      <Cloth corner="right" />
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Link to={`/token/${token.id}`} className={styles.back} aria-label="Back"><IconBack size={22} /></Link>
          <h1>
            <span className={styles.titleWhite}>Buy</span>{' '}
            <span className={styles.titleBlue}>
              ${token.ticker}
              <Drips className={styles.titleDrips} />
            </span>
          </h1>
        </div>
      </header>

      <div className={`card ${styles.card}`}>
        <label className={styles.label} htmlFor="buy-amount">Amount (TON)</label>
        <div className={styles.amountRow}>
          <input id="buy-amount" className={styles.amountInput} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))} inputMode="decimal" />
          <span className={styles.tonSide}>TON <TokenAvatar emoji={token.emoji} color={token.color} size={24} imageUrl={token.imageUrl} /></span>
        </div>
        {inputError && <p className="negative" style={{ fontSize: 12 }}>{inputError}</p>}
        <div className={styles.row}>
          <span className={styles.rowLabel}>Estimated {token.ticker} received <IconInfo size={13} /></span>
          <span className={styles.est}><strong>{quote ? formatTokens(quote.tokensOut) : '0'}</strong><span className={styles.estTicker}>{token.ticker}</span></span>
        </div>
        {quote && (
          <>
            <div className={styles.row}>
              <span className={styles.rowLabel}>Minimum received (1% slippage)</span>
              <span className={styles.fee}>{formatTokens(withSlippage(quote.tokensOut))}</span>
            </div>
            <div className={styles.row}>
              <span className={styles.rowLabel}>Trading fee ({CONFIG.tradeFeePercent}%)</span>
              <span className={styles.fee}>{formatTon(quote.fee)} TON</span>
            </div>
          </>
        )}
        <hr className={styles.sep} />
        <div className={styles.row}>
          <span className={styles.rowLabel}>Network fee (unused part refunded)</span>
          <span className={styles.fee}>{formatTon(BUY_GAS)} TON <IconCheck size={14} /></span>
        </div>
      </div>

      <p className={styles.secure}><IconShield size={15} /> Secure transaction on TON Blockchain</p>
      {referrer && <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>Referred by {walletDisplayAddress(referrer.toString())} · they get part of the fee, you pay nothing extra</p>}
      {pending.map((t) => (
        <div key={t.id} className={styles.notice} role="status">
          <span>
            {Date.now() - t.createdAt > STALE_AFTER_MS
              ? 'We could not see this trade on-chain. Check your wallet history.'
              : `Your ${t.kind} is still pending — we'll keep checking. Check your wallet before trying again.`}
          </span>
          {Date.now() - t.createdAt > STALE_AFTER_MS && <button type="button" className="btn-ghost" onClick={() => dismiss(t.id)}>Dismiss</button>}
        </div>
      ))}
      {!live && !busy && (
        <div className={styles.notice} role="status">
          <span>{checking ? 'Loading the live price…' : 'Could not load the live price. Buying resumes once it loads.'}</span>
          {!checking && <button type="button" className="btn-ghost" onClick={retry}>Try again</button>}
        </div>
      )}
      {live && address && balance === null && !busy && (
        <div className={styles.notice} role="status">
          <span>Could not read your balance, so buying is paused.</span>
          <button type="button" className="btn-ghost" onClick={retry}>Try again</button>
        </div>
      )}
      <button type="button" className={`btn-primary ${styles.confirm}`} onClick={confirm} disabled={busy || pending.length > 0 || !quote || (connected && !live)}>
        {phase === 'signing' ? 'Confirm in your wallet…' : pending.length > 0 ? 'Waiting for confirmation…' : connected ? `Confirm buy · ${amount || '0'} TON` : 'Connect wallet'}
      </button>
    </div>
  );
}
