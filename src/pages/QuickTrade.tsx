import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Address } from '@ton/core';
import { IconInfo, IconPencil, IconReceipt } from '../components/Icons';
import { TokenStrip } from '../components/TokenStrip';
import { TokenUnavailable } from '../components/TokenUnavailable';
import { AppHeader, Chips, Segmented, Sheet, Stepper, SummaryRow, type StepState } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { useToken } from '../data/tokens';
import {
  buildBuyBody,
  buildSellBody,
  BUY_GAS,
  canSendSell,
  computeWalletAddress,
  formatTokens,
  formatTon,
  MIN_TRADE,
  parseAmount,
  quoteBuy,
  quoteSell,
  SELL_VALUE,
  spotPriceTon,
  withSlippage,
} from '../lib/contracts';
import { CONFIG, friendlyAddress, walletDisplayAddress } from '../lib/config';
import { newQueryId } from '../lib/pendingTrades';
import { getReferrer } from '../lib/referral';
import { buyAmountForPercent, nanoToInput, priceImpactPercent, sellAmountForPercent } from '../lib/tradeMath';
import {
  formatSlippage,
  MAX_SLIPPAGE_BPS,
  MIN_SLIPPAGE_BPS,
  reserveNano,
  saveTradeSettings,
  SLIPPAGE_CHOICES,
  tradeSettings,
} from '../lib/tradeSettings';
import { STALE_AFTER_MS, usePendingTrades } from '../lib/usePendingTrades';
import { useTonBalance } from '../lib/useTonBalance';
import styles from './QuickTrade.module.css';

export type TradeMode = 'buy' | 'sell';
type Phase = 'idle' | 'signing';
type Basis = 'ton' | 'pct';

/** Keeps digits and one decimal point. */
const cleanDecimal = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
const EXIT_SIZES = [25, 50, 75, 100];

function impactText(p: number | null): string {
  if (p === null) return '—';
  return p < 0.01 ? '< 0.01%' : `${p.toFixed(2)}%`;
}

/**
 * Quick Buy and Quick Sell (Bandana Edition "Quick Trade"). Every amount, quote and fee comes from the token's live
 * curve read and the wallet's own balances; nothing is sent until the wallet shows the transaction and the user signs.
 */
export function QuickTrade({ mode }: { mode: TradeMode }) {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { connected, connect, sendTransaction, address } = useWallet();
  const { token, balance, status, live, checking, retry, apply } = useToken(id, address);
  const settings = tradeSettings.use();
  const ton = useTonBalance(connected ? address : null);

  const [amount, setAmount] = useState(mode === 'buy' ? settings.buyPresets[1] ?? settings.buyPresets[0] ?? '1' : '');
  // A chip fills in an exact nano amount (100% is the whole balance, never a rounded one); typing clears it.
  const [exact, setExact] = useState<bigint | null>(null);
  const [basis, setBasis] = useState<Basis>('ton');
  const [pct, setPct] = useState<number | null>(null);
  const [customPct, setCustomPct] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipText, setSlipText] = useState('');
  const [exitOpen, setExitOpen] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  // A trade not yet seen on-chain is kept in storage and watched, so a reload or navigation does not lose it.
  const { pending, track, dismiss } = usePendingTrades(id, address, (t, l) => {
    if (t.kind === 'buy') {
      const got = l.balance !== null ? l.balance - BigInt(t.startBalance) : BigInt(t.amount);
      showToast(`Bought ~${formatTokens(got)} ${l.token.symbol || 'tokens'}`);
    } else {
      const sold = l.balance !== null ? BigInt(t.startBalance) - l.balance : BigInt(t.amount);
      showToast(`Sold ${formatTokens(sold)} ${l.token.symbol || 'tokens'}. Your TON payout (about ${formatTon(BigInt(t.tonAmount))} TON) is on its way.`);
      setAmount('');
      setExact(null);
      setPct(null);
    }
    ton.refresh();
    apply(l);
    if (t.kind === 'buy') navigate(`/token/${id}`, { replace: true });
  }, apply);

  const slippageBps = mode === 'buy' ? settings.buySlippageBps : settings.sellSlippageBps;
  const slip = BigInt(slippageBps);
  const reserve = reserveNano(settings);
  // ADR-008: the referrer from the link that opened the app, never the buyer.
  const referrer = mode === 'buy' ? getReferrer(address) : null;

  // ── Amounts and quotes ────────────────────────────────────────────────
  const held = balance ?? 0n;
  const typed = parseAmount(amount);
  const inputNano = exact ?? typed;
  let inputError: string | null = null;
  if (mode === 'buy') {
    if (inputNano === null) inputError = basis === 'pct' ? 'Pick a percentage of your TON' : 'Enter a number like 1.5';
    else if (inputNano < MIN_TRADE) inputError = `Minimum buy is ${formatTon(MIN_TRADE)} TON`;
    else if (connected && ton.balance !== null && inputNano + BUY_GAS > ton.balance) inputError = 'Not enough TON for this buy and its network fee';
  } else if (inputNano === null || inputNano === 0n) inputError = 'Enter an amount';
  else if (connected && balance !== null && inputNano > held) inputError = 'More than you hold';

  const reserves = token?.reserves;
  const buyQuote = mode === 'buy' && reserves && inputNano && !inputError ? quoteBuy(inputNano, reserves) : null;
  const sellQuote = mode === 'sell' && reserves && inputNano && !inputError ? quoteSell(inputNano, reserves) : null;
  const spot = reserves ? spotPriceTon(reserves) : 0;
  const impact = buyQuote && inputNano && buyQuote.tokensOut > 0n
    ? priceImpactPercent(spot, Number(inputNano - buyQuote.fee) / Number(buyQuote.tokensOut))
    : sellQuote && inputNano
      ? priceImpactPercent(spot, Number(sellQuote.tonOut + sellQuote.fee) / Number(inputNano))
      : null;
  const hasQuote = !!(buyQuote || sellQuote);
  const sendable = mode === 'sell' ? canSendSell(connected, live, balance) : true;
  const large = (() => {
    const limit = parseAmount(settings.largeTradeTon);
    if (!settings.confirmLarge || limit === null) return false;
    if (buyQuote && inputNano) return inputNano > limit;
    if (sellQuote) return sellQuote.tonOut > limit;
    return false;
  })();

  // ── Inputs ─────────────────────────────────────────────────────────────
  function typeAmount(v: string) {
    setAmount(cleanDecimal(v));
    setExact(null);
    setPct(null);
    setBasis('ton');
  }
  function pickPreset(p: string) {
    setBasis('ton');
    setAmount(p);
    setExact(null);
    setPct(null);
  }
  function pickCustom() {
    setBasis('ton');
    setAmount('');
    setExact(null);
    setPct(null);
    amountRef.current?.focus();
  }
  function pickBuyPct(p: number) {
    const v = buyAmountForPercent(ton.balance, reserve, p);
    if (v === null) return;
    setBasis('pct');
    setPct(p);
    setExact(v);
    setAmount(nanoToInput(v));
  }
  function pickSellPct(p: number) {
    const v = sellAmountForPercent(balance, p);
    if (v === null) return;
    setPct(p);
    setExact(v);
    setAmount(nanoToInput(v));
  }
  function applyCustomPct() {
    const n = Number(customPct);
    if (!Number.isFinite(n) || n <= 0 || n > 100) {
      showToast('Enter a percentage from 0.01 to 100');
      return;
    }
    pickSellPct(n);
    setCustomOpen(false);
  }
  function saveSlippage(bps: number) {
    const clamped = Math.min(MAX_SLIPPAGE_BPS, Math.max(MIN_SLIPPAGE_BPS, Math.round(bps)));
    const next = mode === 'buy' ? { ...settings, buySlippageBps: clamped } : { ...settings, sellSlippageBps: clamped };
    if (!saveTradeSettings(next)) showToast('This device would not save your slippage');
    setSlipOpen(false);
    setSlipText('');
  }
  function saveTypedSlippage() {
    const n = Number(slipText);
    if (!Number.isFinite(n) || n * 100 < MIN_SLIPPAGE_BPS || n * 100 > MAX_SLIPPAGE_BPS) {
      showToast(`Slippage must be ${formatSlippage(MIN_SLIPPAGE_BPS)} to ${formatSlippage(MAX_SLIPPAGE_BPS)}`);
      return;
    }
    saveSlippage(n * 100);
  }

  // ── Sending ────────────────────────────────────────────────────────────
  function primary() {
    if (!connected) {
      connect();
      return;
    }
    if (!hasQuote) return;
    if (settings.quickReview || large) setReviewOpen(true);
    else void send();
  }

  async function send() {
    setReviewOpen(false);
    // One trade at a time: never sign a second one while one is being signed or is still waiting for the chain.
    if (phase !== 'idle' || pending.length > 0) return;
    if (!token || !inputNano) return;
    if (!connected || !address) {
      connect();
      return;
    }
    // The quote, the minimum and the confirmation baseline must come from a live read, never from an older copy.
    if (!live) return;
    if (mode === 'buy') {
      if (!buyQuote) return;
      if (balance === null) {
        showToast('Could not read your balance. Checking again…');
        retry();
        return;
      }
      const minOut = withSlippage(buyQuote.tokensOut, slip);
      const queryId = newQueryId();
      setPhase('signing');
      try {
        await sendTransaction({
          to: friendlyAddress(Address.parse(token.id)),
          amount: (inputNano + BUY_GAS).toString(),
          payload: buildBuyBody(inputNano, minOut, queryId, referrer).toBoc().toString('base64'),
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
        tonAmount: inputNano.toString(),
        createdAt: Date.now(),
      });
      return;
    }
    if (!sellQuote || !sendable) return;
    if (sellQuote.tonOut <= 0n) {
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
    const minOut = withSlippage(sellQuote.tonOut, slip);
    setPhase('signing');
    try {
      // The wallet app shows this as a burn: selling returns tokens to the curve for TON.
      await sendTransaction({
        to: friendlyAddress(wallet),
        amount: SELL_VALUE.toString(),
        payload: buildSellBody(inputNano, minOut, owner, queryId).toBoc().toString('base64'),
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
      amount: inputNano.toString(),
      tonAmount: sellQuote.tonOut.toString(),
      createdAt: Date.now(),
    });
  }

  // ── Screens a trade cannot happen on ─────────────────────────────────
  const title = mode === 'buy' ? 'BUY' : 'SELL';
  if (status === 'loading') {
    return (
      <div className="page page--no-nav">
        <AppHeader scene={mode === 'buy' ? 'turbo' : 'bike'} title="QUICK" accent={title} back={`/token/${id}`} />
        <p className="loading-pulse">Loading token…</p>
      </div>
    );
  }
  if (!token) return <TokenUnavailable status={status} onRetry={retry} />;
  if (token.source === 'launchpad' && token.graduated && !token.migrated) {
    return (
      <div className="page page--no-nav">
        <AppHeader scene={mode === 'buy' ? 'turbo' : 'bike'} title="QUICK" accent={title} back={`/token/${token.id}`} />
        <TokenStrip token={token} />
        <div className="notice notice--warn" role="status">
          This token reached its 1,500 TON goal. Curve trading is closed and its STON.fi pool is not open yet. Don't trade in
          look-alike pools — wait until the pool opens from its token page.
        </div>
        <Link to={`/token/${token.id}`} className="btn-secondary">Back to the token</Link>
      </div>
    );
  }
  if (token.source !== 'launchpad' || token.graduated) {
    const swap = mode === 'buy' ? `ft=TON&tt=${token.id}` : `ft=${token.id}&tt=TON`;
    return (
      <div className="page page--no-nav">
        <AppHeader scene={mode === 'buy' ? 'turbo' : 'bike'} title="QUICK" accent={title} back={`/token/${token.id}`} />
        <TokenStrip token={token} />
        <p className="muted">This token trades on STON.fi now, so it is bought and sold there.</p>
        <a className="btn-primary" href={`https://app.ston.fi/swap?${swap}`} target="_blank" rel="noopener noreferrer">Open STON.fi</a>
      </div>
    );
  }

  // ── The form ───────────────────────────────────────────────────────────
  const busy = phase !== 'idle';
  const ticker = token.ticker || 'tokens';
  const stale = pending.some((t) => Date.now() - t.createdAt > STALE_AFTER_MS);
  const steps: { label: string; state: StepState }[] = busy
    ? [{ label: 'Signature', state: 'current' }, { label: 'Submitted', state: 'todo' }, { label: 'Settled', state: 'todo' }]
    : pending.length > 0
      ? [{ label: 'Signature', state: 'done' }, { label: 'Submitted', state: 'current' }, { label: 'Settled', state: 'todo' }]
      : [{ label: 'Signature', state: 'todo' }, { label: 'Submitted', state: 'todo' }, { label: 'Settled', state: 'todo' }];
  const stepTitle = busy ? 'Awaiting signature' : pending.length > 0 ? (stale ? 'Not seen on-chain yet' : 'Submitted · waiting for the chain') : 'Order steps';
  const showSteps = mode === 'sell' || busy || pending.length > 0;

  const estReceive = buyQuote ? `${formatTokens(buyQuote.tokensOut)} ${ticker}` : sellQuote ? `${formatTon(sellQuote.tonOut)} TON` : null;
  const minReceive = buyQuote
    ? `${formatTokens(withSlippage(buyQuote.tokensOut, slip))} ${ticker}`
    : sellQuote
      ? `${formatTon(withSlippage(sellQuote.tonOut, slip))} TON`
      : null;
  const fees = buyQuote ? `${formatTon(buyQuote.fee)} + ${formatTon(BUY_GAS)} TON` : sellQuote ? `${formatTon(sellQuote.fee)} + ${formatTon(SELL_VALUE)} TON` : null;
  const buttonText = busy
    ? 'Confirm in your wallet…'
    : pending.length > 0
      ? 'Waiting for confirmation…'
      : !connected
        ? 'Connect wallet'
        : settings.quickReview || large
          ? mode === 'buy' ? 'Review buy' : 'Review sell'
          : mode === 'buy' ? `Buy · ${amount || '0'} TON` : `Sell · ${amount || '0'} ${ticker}`;
  const buyPctOff = !connected || ton.balance === null;

  return (
    <div className={`page page--no-nav ${styles.page}`}>
      <AppHeader scene={mode === 'buy' ? 'turbo' : 'bike'} title="QUICK" accent={title} back={`/token/${token.id}`} />
      <div className={styles.body}>
        <TokenStrip token={token} showStage={false} />

        <Segmented
          label="Trade side"
          className={mode === 'sell' ? styles.segSell : ''}
          options={[{ value: 'buy', label: 'Buy' }, { value: 'sell', label: 'Sell' }]}
          value={mode}
          onChange={(v) => v !== mode && navigate(`/${v}/${token.id}`, { replace: true })}
        />

        {mode === 'buy' ? (
          <>
            <div className={styles.field}>
              <label className="field-label" htmlFor="qt-amount">Amount</label>
              <div className={styles.amountBox}>
                <input
                  id="qt-amount"
                  ref={amountRef}
                  className={styles.amountInput}
                  value={amount}
                  placeholder="0"
                  inputMode="decimal"
                  autoComplete="off"
                  onChange={(e) => typeAmount(e.target.value)}
                  aria-describedby="qt-amount-note"
                />
                <span className={styles.unit}>TON</span>
              </div>
              <p id="qt-amount-note" className={amount && inputError ? 'field-error' : 'sr-only'}>{amount && inputError ? inputError : ''}</p>
            </div>

            <Segmented
              label="Amount basis"
              options={[{ value: 'ton', label: 'TON amount' }, { value: 'pct', label: '% balance', disabled: buyPctOff }]}
              value={basis}
              onChange={(v) => {
                if (v === 'ton') setBasis('ton');
                else pickBuyPct(pct ?? settings.sellPercents[1] ?? 25);
              }}
            />

            <div className={styles.rowHead}>
              <span className="field-label">TON presets</span>
              <Link to="/settings/trading" className={styles.editLink}><IconPencil size={15} /> Edit presets</Link>
            </div>
            <Chips
              label="TON presets"
              even
              options={[...settings.buyPresets.map((p) => ({ value: p, label: p })), { value: '__custom', label: 'Custom' }]}
              value={basis === 'ton' && !exact ? (settings.buyPresets.includes(amount) ? amount : amount ? '__custom' : null) : null}
              onChange={(v) => (v === '__custom' ? pickCustom() : pickPreset(v))}
            />

            <span className="field-label">% of spendable TON</span>
            <Chips
              label="Percent of spendable TON"
              even
              options={[10, 25, 50, 75, 100].map((p) => ({ value: String(p), label: `${p}%`, disabled: buyPctOff }))}
              value={basis === 'pct' && pct !== null ? String(pct) : null}
              onChange={(v) => pickBuyPct(Number(v))}
            />
            <p className="hint">
              <IconInfo size={15} />
              {!connected
                ? 'Connect a wallet to buy by a share of your TON.'
                : ton.loading
                  ? 'Reading your TON balance…'
                  : ton.balance === null
                    ? 'Could not read your TON balance, so % buys are off.'
                    : `Gas reserve stays in your wallet (${formatTon(reserve + BUY_GAS)} TON kept back).`}
              {connected && !ton.loading && ton.balance === null && (
                <button type="button" className="btn-ghost" onClick={ton.refresh}>Try again</button>
              )}
            </p>
          </>
        ) : (
          <>
            <div className={styles.field}>
              <label className="field-label" htmlFor="qt-amount">Token amount</label>
              <div className={styles.amountBox}>
                <input
                  id="qt-amount"
                  ref={amountRef}
                  className={styles.amountInput}
                  value={amount}
                  placeholder={`0.00 ${ticker}`}
                  inputMode="decimal"
                  autoComplete="off"
                  onChange={(e) => typeAmount(e.target.value)}
                  aria-describedby="qt-amount-note"
                />
                <span className={styles.balance}>Balance: {connected && balance !== null ? formatTokens(held) : '—'}</span>
              </div>
              <p id="qt-amount-note" className={amount && inputError ? 'field-error' : 'sr-only'}>{amount && inputError ? inputError : ''}</p>
            </div>

            <span className="field-label">% of {ticker} balance</span>
            <Chips
              label={`Percent of ${ticker} balance`}
              even
              options={settings.sellPercents.map((p) => ({ value: String(p), label: `${p}%`, disabled: !connected || balance === null }))}
              value={pct !== null ? String(pct) : null}
              onChange={(v) => pickSellPct(Number(v))}
            />
            {customOpen ? (
              <div className={styles.customRow}>
                <input
                  className={`input ${styles.customInput}`}
                  value={customPct}
                  onChange={(e) => setCustomPct(cleanDecimal(e.target.value))}
                  placeholder="Custom %"
                  inputMode="decimal"
                  aria-label="Custom percentage of your balance"
                />
                <button type="button" className="btn-secondary btn-sm" onClick={applyCustomPct} disabled={!connected || balance === null}>Use</button>
              </div>
            ) : (
              <button type="button" className={styles.lineButton} onClick={() => setCustomOpen(true)} disabled={!connected || balance === null}>
                <span>{pct !== null && !settings.sellPercents.includes(pct) ? `Custom ${pct}%` : 'Custom %'}</span>
                <IconPencil size={17} />
              </button>
            )}
            <div className={styles.recover} aria-disabled="true">
              <IconReceipt size={22} />
              <span className={styles.recoverText}>
                <strong>Recover initial</strong>
                <span>Requires complete cost basis</span>
              </span>
              <span className="planned">Planned</span>
            </div>
          </>
        )}

        {mode === 'buy' && (
          <div className={styles.slipRow}>
            <span className="field-label">Slippage</span>
            <button type="button" className={styles.slipPill} onClick={() => setSlipOpen(true)} aria-label={`Slippage ${formatSlippage(slippageBps)}, change`}>
              {formatSlippage(slippageBps)} <IconPencil size={15} />
            </button>
          </div>
        )}

        <div className={`panel ${styles.summary}`}>
          <SummaryRow label="Estimated receive" value={estReceive ?? `— ${mode === 'buy' ? ticker : 'TON'}`} />
          <SummaryRow label="Minimum receive" value={minReceive ?? `— ${mode === 'buy' ? ticker : 'TON'}`} />
          <SummaryRow label="Price impact" value={impactText(impact)} />
          {mode === 'buy' && <SummaryRow label="Fees + network budget" value={fees ?? 'See quote'} />}
        </div>

        {mode === 'sell' && (
          <>
            <button type="button" className={styles.previewLink} onClick={() => setExitOpen(true)}>Preview exit sizes</button>
            <div className={styles.slipRow}>
              <span className="field-label">Slippage</span>
              <button type="button" className={styles.slipPill} onClick={() => setSlipOpen(true)} aria-label={`Slippage ${formatSlippage(slippageBps)}, change`}>
                {formatSlippage(slippageBps)} <IconPencil size={15} />
              </button>
            </div>
          </>
        )}

        {referrer && (
          <p className="hint">Referred by {walletDisplayAddress(referrer.toString())} · they get part of the fee, you pay nothing extra</p>
        )}
        {pending.map((t) => (
          <div key={t.id} className="notice" role="status">
            <span style={{ flex: 1 }}>
              {Date.now() - t.createdAt > STALE_AFTER_MS
                ? 'We could not see this trade on-chain. Check your wallet history.'
                : `Your ${t.kind} is still pending — we'll keep checking. Check your wallet before trying again.`}
            </span>
            {Date.now() - t.createdAt > STALE_AFTER_MS && <button type="button" className="btn-ghost" onClick={() => dismiss(t.id)}>Dismiss</button>}
          </div>
        ))}
        {!live && !busy && (
          <div className="notice notice--warn" role="status">
            <span style={{ flex: 1 }}>
              {checking ? 'Loading the live price…' : `Could not load the live price. ${mode === 'buy' ? 'Buying' : 'Selling'} resumes once it loads.`}
            </span>
            {!checking && <button type="button" className="btn-ghost" onClick={retry}>Try again</button>}
          </div>
        )}
        {live && connected && address && balance === null && !busy && (
          <div className="notice notice--warn" role="status">
            <span style={{ flex: 1 }}>Could not read your balance, so {mode === 'buy' ? 'buying' : 'selling'} is paused.</span>
            <button type="button" className="btn-ghost" onClick={retry}>Try again</button>
          </div>
        )}

        <button
          type="button"
          className={`btn-primary ${styles.go}`}
          onClick={primary}
          disabled={busy || pending.length > 0 || (connected && (!hasQuote || !live || !sendable))}
        >
          {buttonText}
        </button>

        {showSteps && (
          <div className={`panel ${styles.steps}`} aria-live="polite">
            <p className={styles.stepsTitle}>{stepTitle}</p>
            <Stepper label="Order progress" steps={steps} />
          </div>
        )}
        <p className={styles.footer}>
          {mode === 'buy' ? 'Review in wallet before signing.' : '100% sells tokens; TON is needed for gas.'}
        </p>
      </div>

      <Sheet scene="helmet" open={reviewOpen} title={mode === 'buy' ? 'Review buy' : 'Review sell'} onClose={() => setReviewOpen(false)}>
        <div className={`panel ${styles.summary}`}>
          <SummaryRow label={mode === 'buy' ? 'You pay' : 'You sell'} value={inputNano ? (mode === 'buy' ? `${nanoToInput(inputNano, 9, 9)} TON` : `${nanoToInput(inputNano, 9, 9)} ${ticker}`) : null} strong />
          <SummaryRow label="Estimated receive" value={estReceive} strong />
          <SummaryRow label={`Minimum receive (${formatSlippage(slippageBps)} slippage)`} value={minReceive} />
          <SummaryRow label="Price impact" value={impactText(impact)} />
          <SummaryRow label={`Trade fee (${CONFIG.tradeFeePercent}%)`} value={buyQuote ? `${formatTon(buyQuote.fee)} TON` : sellQuote ? `${formatTon(sellQuote.fee)} TON` : null} />
          <SummaryRow label="Network budget (unused part refunded)" value={`${formatTon(mode === 'buy' ? BUY_GAS : SELL_VALUE)} TON`} />
        </div>
        {large && <p className="notice notice--warn">This is above your large-trade limit of {settings.largeTradeTon} TON.</p>}
        {mode === 'sell' && <p className="hint">Your wallet will show this as a token burn; the curve pays you TON for it.</p>}
        <button type="button" className="btn-primary" onClick={() => void send()} disabled={busy || pending.length > 0 || !hasQuote || !live || !sendable}>
          Confirm in wallet
        </button>
        <p className={styles.footer}>Nothing is sent until you sign in your wallet.</p>
      </Sheet>

      <Sheet scene="gear" open={slipOpen} title="Slippage" onClose={() => setSlipOpen(false)}>
        <p className="hint">The trade fails instead of filling if you would receive less than this much under the quote.</p>
        <Chips
          label="Slippage"
          even
          options={SLIPPAGE_CHOICES.map((b) => ({ value: String(b), label: formatSlippage(b) }))}
          value={SLIPPAGE_CHOICES.includes(slippageBps) ? String(slippageBps) : null}
          onChange={(v) => saveSlippage(Number(v))}
        />
        <div className={styles.customRow}>
          <input
            className={`input ${styles.customInput}`}
            value={slipText}
            onChange={(e) => setSlipText(cleanDecimal(e.target.value))}
            placeholder={`Custom, ${formatSlippage(MIN_SLIPPAGE_BPS)}–${formatSlippage(MAX_SLIPPAGE_BPS)}`}
            inputMode="decimal"
            aria-label="Custom slippage in percent"
          />
          <button type="button" className="btn-secondary btn-sm" onClick={saveTypedSlippage} disabled={!slipText}>Save</button>
        </div>
      </Sheet>

      <Sheet scene="hourglass" open={exitOpen} title="Exit sizes" onClose={() => setExitOpen(false)}>
        {!connected || balance === null || !reserves ? (
          <p className="hint">{!connected ? 'Connect a wallet to see what your balance would sell for.' : 'Your balance or the live price is not loaded yet.'}</p>
        ) : held === 0n ? (
          <p className="hint">You hold no {ticker}.</p>
        ) : (
          <div className={`panel ${styles.summary}`}>
            {EXIT_SIZES.map((p) => {
              const size = sellAmountForPercent(balance, p) ?? 0n;
              const q = size > 0n ? quoteSell(size, reserves) : null;
              return (
                <button
                  key={p}
                  type="button"
                  className={styles.exitRow}
                  onClick={() => {
                    pickSellPct(p);
                    setExitOpen(false);
                  }}
                >
                  <span>{p}% · {formatTokens(size)} {ticker}</span>
                  <span className="num">{q ? `≈ ${formatTon(q.tonOut)} TON` : '—'}</span>
                </button>
              );
            })}
          </div>
        )}
        <p className="hint">Quotes from the live curve before fees change it; each is before slippage.</p>
      </Sheet>
    </div>
  );
}
