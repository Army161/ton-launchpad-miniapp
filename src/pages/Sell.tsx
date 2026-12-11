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
  buildSellBody,
  canSendSell,
  computeWalletAddress,
  formatTokens,
  formatTon,
  formatUnits,
  parseAmount,
  quoteSell,
  SELL_VALUE,
  withSlippage,
} from '../lib/contracts';
import { CONFIG, friendlyAddress } from '../lib/config';
import { newQueryId } from '../lib/pendingTrades';
import { STALE_AFTER_MS, usePendingTrades } from '../lib/usePendingTrades';
import styles from './Buy.module.css';

type Phase = 'idle' | 'signing';

export function Sell() {
  const { id = '' } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const { connected, connect, sendTransaction, address } = useWallet();
  const { token, balance, status, live, checking, retry, apply } = useToken(id, address);
  const [amount, setAmount] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  // A sell not yet seen on-chain is kept in storage and watched, so a reload or navigation does not lose it.
  const { pending, track, dismiss } = usePendingTrades(id, address, (t, l) => {
    if (t.kind !== 'sell') return apply(l); // a buy started elsewhere confirmed: just refresh
    const sold = l.balance !== null ? BigInt(t.startBalance) - l.balance : BigInt(t.amount);
    showToast(`Sold ${formatTokens(sold)} ${l.token.symbol || 'tokens'}. Your TON payout (about ${formatTon(BigInt(t.tonAmount))} TON) is on its way.`);
    setAmount('');
    apply(l);
  }, apply);

  const tokensIn = parseAmount(amount);
  const held = balance ?? 0n;
  const inputError =
    tokensIn === null || tokensIn === 0n
      ? 'Enter an amount'
      : connected && balance !== null && tokensIn > held
        ? 'More than you hold'
        : null;
  const quote = token?.reserves && tokensIn && !inputError ? quoteSell(tokensIn, token.reserves) : null;
  const sendable = canSendSell(connected, live, balance);

  async function confirm() {
    if (!token || !quote || !tokensIn) return;
    if (!connected || !address) {
      connect();
      return;
    }
    // The quote, the balance and the confirmation baseline must come from a live read, never from an older copy.
    if (!sendable) return;
    if (quote.tonOut <= 0n) {
      showToast('Amount too small to sell');
      return;
    }
    if (!token.dexRouter) {
      showToast('Token data is still loading, try again');
      return;
    }
    const owner = Address.parse(address);
    const wallet = await computeWalletAddress(owner, Address.parse(token.id), Address.parse(token.dexRouter));
    const queryId = newQueryId();
    const minOut = withSlippage(quote.tonOut);
    setPhase('signing');
    try {
      // The wallet app shows this as a burn: selling returns tokens to the curve for TON.
      await sendTransaction({
        to: friendlyAddress(wallet),
        amount: SELL_VALUE.toString(),
        payload: buildSellBody(tokensIn, minOut, owner, queryId).toBoc().toString('base64'),
      });
    } catch (err) {
      setPhase('idle');
      showToast(err instanceof Error && /reject|cancel/i.test(err.message) ? 'Transaction cancelled' : 'Wallet did not send the transaction');
      return;
    }
    setPhase('idle');
    track({
      id: `${address}:${queryId}`,
      kind: 'sell',
      token: id,
      holder: address,
      queryId: queryId.toString(),
      startBalance: held.toString(),
      amount: tokensIn.toString(),
      tonAmount: quote.tonOut.toString(),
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
        <p style={{ marginTop: 24 }} className="muted">This token reached its 1,500 TON goal. Curve trading is closed and its STON.fi pool is not open yet. Don't trade in look-alike pools — wait until it opens here.</p>
      </div>
    );
  }
  if (token.source !== 'launchpad' || token.graduated) {
    return (
      <div className="page page--no-nav">
        <Link to={`/token/${token.id}`} className="btn-ghost"><IconBack /> Back</Link>
        <p style={{ marginTop: 24 }} className="muted">This token trades on STON.fi now.</p>
        <a className="btn-primary" href={`https://app.ston.fi/swap?ft=${token.id}&tt=TON`} target="_blank" rel="noopener noreferrer">Open STON.fi</a>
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
            <span className={styles.titleWhite}>Sell</span>{' '}
            <span className={styles.titleBlue}>
              ${token.ticker}
              <Drips className={styles.titleDrips} />
            </span>
          </h1>
        </div>
      </header>

      <div className={`card ${styles.card}`}>
        <label className={styles.label} htmlFor="sell-amount">
          Amount ({token.ticker})
          {connected && balance !== null ? <> · you hold <span className={styles.labelNum}>{formatTokens(held)}</span></> : null}
        </label>
        <div className={styles.amountRow}>
          <input id="sell-amount" className={styles.amountInput} value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))} inputMode="decimal" />
          <span className={styles.tonSide}>{token.ticker}<TokenAvatar emoji={token.emoji} color={token.color} size={24} imageUrl={token.imageUrl} /></span>
        </div>
        {connected && held > 0n && (
          <button type="button" className="btn-ghost" style={{ fontSize: 12, alignSelf: 'flex-end' }} onClick={() => setAmount(formatUnits(held, 9, 9).replace(/,/g, ''))}>
            Max
          </button>
        )}
        {amount && inputError && <p className="negative" style={{ fontSize: 12 }}>{inputError}</p>}
        <div className={styles.row}>
          <span className={styles.rowLabel}>Estimated TON received <IconInfo size={13} /></span>
          <span className={styles.est}><strong>{quote ? formatTon(quote.tonOut) : '0'}</strong><span className={styles.estTicker}>TON</span></span>
        </div>
        {quote && (
          <>
            <div className={styles.row}>
              <span className={styles.rowLabel}>Minimum received (1% slippage)</span>
              <span className={styles.fee}>{formatTon(withSlippage(quote.tonOut))} TON</span>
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
          <span className={styles.fee}>{formatTon(SELL_VALUE)} TON <IconCheck size={14} /></span>
        </div>
      </div>

      <p className={styles.secure}><IconShield size={15} /> Your wallet will show this as a token burn; the curve pays you TON for it.</p>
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
          <span>{checking ? 'Loading the live price…' : 'Could not load the live price. Selling resumes once it loads.'}</span>
          {!checking && <button type="button" className="btn-ghost" onClick={retry}>Try again</button>}
        </div>
      )}
      {live && !sendable && !busy && (
        <div className={styles.notice} role="status">
          <span>Could not read your balance, so selling is paused.</span>
          <button type="button" className="btn-ghost" onClick={retry}>Try again</button>
        </div>
      )}
      <button type="button" className={`btn-primary ${styles.confirm}`} onClick={confirm} disabled={busy || pending.length > 0 || !quote || !sendable}>
        {phase === 'signing' ? 'Confirm in your wallet…' : pending.length > 0 ? 'Waiting for confirmation…' : connected ? `Confirm sell · ${amount || '0'} ${token.ticker}` : 'Connect wallet'}
      </button>
    </div>
  );
}
