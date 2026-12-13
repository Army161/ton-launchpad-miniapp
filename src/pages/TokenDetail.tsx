import { Artwork } from '../components/Artwork';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Address } from '@ton/core';
import { TokenUnavailable } from '../components/TokenUnavailable';
import { TokenStrip } from '../components/TokenStrip';
import { AppHeader, EmptyState, Segmented, SummaryRow } from '../components/ui';
import { IconChart, IconExternal, IconPeople, IconReceipt, IconShield } from '../components/Icons';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { PriceChart } from '../components/PriceChart';
import { TradeFeed } from '../components/TradeFeed';
import { useToken, type Token } from '../data/tokens';
import { buildMigrateBody, MIGRATE_VALUE } from '../lib/contracts';
import { CONFIG, explorerUrl, friendlyAddress, walletDisplayAddress } from '../lib/config';
import { formatChange, formatTonPrice, formatUsdPrice } from '../lib/format';
import { waitForToken } from '../lib/launchpadApi';
import { LINK_LABELS } from '../lib/metadata';
import { newerTradeCount, RANGES, type Metric, type Range } from '../lib/tradeHistory';
import { useTrades, type TradesState } from '../lib/useTrades';
import styles from './TokenDetail.module.css';

const Candles = lazy(() => import('../components/Candles'));

type Tab = 'activity' | 'holders' | 'checks';

/** The Token Terminal: the token's real state, its graduation stage, and the way to trade it. */
export function TokenDetail() {
  const { id = '' } = useParams<{ id: string }>();
  // Create sends a launch here before it is confirmed: keep looking for the token for a while.
  const location = useLocation();
  const launched = (location.state as { launched?: boolean } | null)?.launched === true;
  const { token, status, live, checking, retry, apply } = useToken(id, undefined, { retryNotFound: launched });
  const [metric, setMetric] = useState<Metric>('price');
  const [tab, setTab] = useState<Tab>('activity');
  const [range, setRange] = useState<Range>('5m');
  // Indexed trades (ADR-015): only launchpad tokens have a curve to index; read again when the minter counts a trade.
  const { state: trades, retry: retryTrades } = useTrades(id, token?.source === 'launchpad', token?.tradeCount);
  // Someone else traded since the token was read: the chart has the trade, so look the token up again for its price.
  // Keyed on the history's count, so one newer count asks once.
  const newerCount = trades.status === 'ok' ? newerTradeCount(trades.history, token?.tradeCount) : null;
  useEffect(() => {
    if (newerCount != null) retry();
  }, [newerCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useNow(15_000);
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
        <AppHeader scene={tab === 'checks' ? 'shield' : 'racer'} title="TOKEN" accent="TERMINAL" back compact />
        <p className="loading-pulse" role="status">Loading token…</p>
      </div>
    );
  }

  if (!token) return <TokenUnavailable status={status} launched={launched} onRetry={retry} />;

  const launchpad = token.source === 'launchpad';
  const onCurve = launchpad && !token.graduated;
  // A launchpad token's STON.fi pool exists only once it is opened (migrated); before that any pool is a look-alike.
  const poolOpen = !launchpad || !!token.migrated;
  const tonviewerUrl = explorerUrl(token.id);
  const dexscreenerUrl = `https://dexscreener.com/ton/${token.id}`;
  const stonfiUrl = `https://app.ston.fi/swap?ft=${token.id}&tt=TON`;

  // A STON.fi market read from the DEX feed has a USD price but no TON one; show the USD price rather than a dash.
  const usdOnly = token.priceTon <= 0 && token.priceUsd > 0;
  const bigValue =
    metric === 'price'
      ? usdOnly
        ? formatUsdPrice(token.priceUsd)
        : formatTonPrice(token.priceTon)
      : token.marketCapTon > 0
        ? `${Math.round(token.marketCapTon).toLocaleString('en-US')} TON`
        : '— TON';
  const hasValue = metric === 'price' ? token.priceTon > 0 || usdOnly : token.marketCapTon > 0;

  return (
    <div className={`page page--no-nav page--wide ${styles.page}`}>
      <AppHeader scene={tab === 'checks' ? 'shield' : 'racer'} title="TOKEN" accent="TERMINAL" back compact />
      <TokenStrip token={token} />

      <div className={styles.grid}>
        <div className={styles.main}>
          <section className={styles.quote} aria-label={metric === 'price' ? 'Price' : 'Market cap'}>
            <div className={styles.quoteTop}>
              <strong className={`${styles.big} num`}>{hasValue ? bigValue : '— TON'}</strong>
              {metric === 'price' && token.change24h != null && hasValue && (
                <span className={`${styles.change} num ${token.change24h >= 0 ? 'positive' : 'negative'}`}>
                  {formatChange(token.change24h)} <span className="muted">24h</span>
                </span>
              )}
            </div>
            {!hasValue ? (
              <p className={styles.quoteSub}>Live quote required</p>
            ) : !live && !checking ? (
              <p className={styles.quoteSub} role="status">
                Last known value. Could not refresh just now.{' '}
                <button type="button" className="btn-ghost btn-sm" onClick={retry}>Try again</button>
              </p>
            ) : (
              <p className={styles.quoteSub}>{launchpad && onCurve ? 'Bonding-curve price' : 'Latest price'}</p>
            )}
            {!hasValue && !live && !checking && (
              <button type="button" className="btn-ghost btn-sm" onClick={retry}>Try again</button>
            )}
          </section>

          <Segmented
            label="Show"
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'price', label: 'Price' },
              { value: 'mcap', label: 'Market cap' },
            ]}
          />

          {launchpad && (
            <div className={styles.ranges} role="group" aria-label="Chart step">
              {RANGES.map((r) => (
                <button key={r} type="button" className="chip" aria-pressed={range === r} onClick={() => setRange(r)}>
                  {r}
                </button>
              ))}
            </div>
          )}

          <History
            token={token}
            trades={trades}
            metric={metric}
            range={range}
            now={now}
            onRetry={retryTrades}
            dexscreenerUrl={dexscreenerUrl}
          />

          <Segmented
            label="Token details"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'activity', label: 'Activity' },
              { value: 'holders', label: 'Holders' },
              { value: 'checks', label: 'Checks' },
            ]}
          />

          {tab === 'activity' && (
            <Activity token={token} trades={trades} now={now} onRetry={retryTrades} tonviewerUrl={tonviewerUrl} />
          )}
          {tab === 'holders' && (
            <EmptyState
              icon={<IconPeople size={22} />}
              title="Holder list not indexed yet"
              text="Tonviewer lists every wallet that holds this token."
            >
              <a href={`${tonviewerUrl}?section=holders`} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                See holders <IconExternal size={14} />
              </a>
            </EmptyState>
          )}
          {tab === 'checks' && <Checks token={token} tonviewerUrl={tonviewerUrl} dexscreenerUrl={dexscreenerUrl} stonfiUrl={stonfiUrl} poolOpen={poolOpen} />}
        </div>

        <aside className={styles.side}>
          {launchpad ? (
            <Passport token={token} />
          ) : (
            <section className="panel">
              <p className="panel-title">Trades on STON.fi</p>
              <p className="panel-sub">This token was not launched here, so there is no bonding curve. Swaps happen on STON.fi.</p>
            </section>
          )}

          {(token.description || (token.links && token.links.length > 0)) && (
            <section className="panel" aria-label="About">
              <p className="panel-title">About</p>
              {token.description && <p className={styles.about}>{token.description}</p>}
              {token.links && token.links.length > 0 && (
                <>
                  <div className={styles.links}>
                    {token.links.map(({ key, url }) => (
                      // A button, not a link: middle-click or "open in new tab" must not skip the notice (SECURITY #42).
                      <button key={key} type="button" className="chip" onClick={() => setLeaving(url)}>
                        {LINK_LABELS[key].label} <IconExternal size={13} />
                      </button>
                    ))}
                  </div>
                  <p className={styles.linksNote}>Links are added by the creator and are not checked by TON Launchpad.</p>
                </>
              )}
            </section>
          )}

          <div className={styles.actions}>
            {onCurve ? (
              <div className="btn-row">
                <Link to={`/buy/${token.id}`} className="btn-primary">Buy</Link>
                <Link to={`/sell/${token.id}`} className="btn-secondary">Sell</Link>
              </div>
            ) : poolOpen ? (
              <a href={stonfiUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
                Trade on STON.fi <IconExternal size={16} />
              </a>
            ) : (
              <FinishGraduation token={token} onDone={apply} />
            )}
          </div>
        </aside>
      </div>

      {leaving && (
        <div role="dialog" aria-modal="true" aria-label="Leaving TON Launchpad" className={styles.leaveLayer} onClick={() => setLeaving(null)}>
          <div className={`panel ${styles.leaveBox}`} onClick={(e) => e.stopPropagation()}>
            <strong>You are leaving TON Launchpad</strong>
            <p className="muted">This link was added by the token's creator and is not checked by us. Never enter your recovery phrase or connect your wallet on a site you don't trust.</p>
            <p className={styles.leaveHost}><strong>{linkHost(leaving)}</strong></p>
            <p className={`muted ${styles.leaveUrl}`}>{leaving}</p>
            <div className="btn-row">
              <button type="button" ref={cancelRef} className="btn-secondary btn-sm" onClick={() => setLeaving(null)}>Cancel</button>
              <button type="button" className="btn-primary btn-sm" onClick={() => { openExternal(leaving); setLeaving(null); }}>Open link</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The current time in unix seconds, ticking every `ms`, so the chart's last step and "5 min ago" stay current. */
function useNow(ms: number): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

/**
 * The price-history panel. Drawn only from indexed curve trades; every other case says plainly why there is no line
 * (not a launchpad token, still loading, could not read) instead of drawing one.
 */
function History({
  token,
  trades,
  metric,
  range,
  now,
  onRetry,
  dexscreenerUrl,
}: {
  token: Token;
  trades: TradesState;
  metric: Metric;
  range: Range;
  now: number;
  onRetry: () => void;
  dexscreenerUrl: string;
}) {
  const [view, setView] = useState<'candles' | 'line'>('candles');
  const label = metric === 'price' ? 'Price history' : 'Market cap history';
  if (token.source !== 'launchpad') {
    return (
      <section className={`panel ${styles.chartEmpty}`} aria-label={label}>
        <IconChart size={28} />
        <p className={styles.chartTitle}>Trades on STON.fi</p>
        <p className={styles.chartText}>This token was not launched here, so there is no curve history. DexScreener charts its pool.</p>
        <a href={dexscreenerUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
          Open DexScreener <IconExternal size={14} />
        </a>
      </section>
    );
  }
  if (trades.status === 'loading') {
    return (
      <section className={`panel ${styles.chartEmpty}`} aria-label={label}>
        <p className="loading-pulse" role="status">Reading trades…</p>
      </section>
    );
  }
  if (trades.status !== 'ok') {
    return (
      <section className={`panel ${styles.chartEmpty}`} aria-label={label}>
        <IconChart size={28} />
        <p className={styles.chartTitle}>{label}</p>
        <p className={styles.chartText} role="status">
          {trades.status === 'error' ? 'Could not read the trades just now.' : 'No trade history for this token.'}
        </p>
        {trades.status === 'error' && (
          <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>Try again</button>
        )}
      </section>
    );
  }
  const { history, stale } = trades;
  const notes: string[] = [];
  if (stale) notes.push('Last read trades. Could not refresh just now.');
  if (!history.complete) {
    notes.push(`Still reading older trades: ${history.trades.length.toLocaleString('en-US')} of ${history.tradeCount.toLocaleString('en-US')} so far.`);
  }
  if (history.truncated) notes.push('Showing the newest 2,000 trades.');

  if (token.graduated) notes.push('Bonding-curve trades only. After graduation, trades happen on STON.fi.');
  return (
    <section className={`panel ${styles.chart}`} aria-label={label}>
      <div className={styles.chartHead}>
        <p className={styles.chartTitle}>{label}</p>
        <span className={styles.chartUnit}>TON · {range}</span>
      </div>
      {history.trades.length === 0 ? (
        <p className={styles.chartText}>{history.complete ? 'No trades yet.' : 'Reading trades…'}</p>
      ) : (
        <>
          <Segmented label="Chart style" value={view} onChange={setView}
            options={[{ value: 'candles', label: 'Candles' }, { value: 'line', label: 'Line' }]} />
          {view === 'line' ? <PriceChart history={history} metric={metric} range={range} now={now} /> :
            <Suspense fallback={<p>Loading chart…</p>}>
              <Candles key={token.id + range + metric} history={history} metric={metric} range={range} />
            </Suspense>}
        </>
      )}
      {notes.map((n) => (
        <p key={n} className={styles.chartNote}>{n}</p>
      ))}
      {stale && (
        <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>Try again</button>
      )}
    </section>
  );
}

/** The Activity tab: the token's curve trades, newest first, read from the indexer. */
function Activity({
  token,
  trades,
  now,
  onRetry,
  tonviewerUrl,
}: {
  token: Token;
  trades: TradesState;
  now: number;
  onRetry: () => void;
  tonviewerUrl: string;
}) {
  const tonviewer = (
    <a href={tonviewerUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
      See transactions <IconExternal size={14} />
    </a>
  );
  if (token.source !== 'launchpad') {
    return (
      <EmptyState icon={<IconReceipt size={22} />} title="Trades on STON.fi" text="This token was not launched here. Tonviewer lists its transactions.">
        {tonviewer}
      </EmptyState>
    );
  }
  if (trades.status === 'loading') return <p className="loading-pulse" role="status">Reading trades…</p>;
  if (trades.status !== 'ok') {
    return (
      <EmptyState
        icon={<IconReceipt size={22} />}
        title={trades.status === 'error' ? 'Could not read the trades just now' : 'No trade history for this token'}
        text="Every buy and sell is on-chain, so Tonviewer lists them too."
      >
        {trades.status === 'error' && <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>Try again</button>}
        {tonviewer}
      </EmptyState>
    );
  }
  const { history } = trades;
  if (history.trades.length === 0) {
    return (
      <EmptyState
        icon={<IconReceipt size={22} />}
        title={history.complete ? 'No trades yet' : 'Reading trades…'}
        text={history.complete ? 'The first buy will show here.' : 'The first trades are on their way.'}
      >
        {tonviewer}
      </EmptyState>
    );
  }
  return (
    <section className="panel" aria-label="Activity">
      <TradeFeed trades={history.trades} symbol={token.ticker} now={now} />
      <p className={styles.chartNote}>
        {history.complete
          ? `${history.tradeCount.toLocaleString('en-US')} curve ${history.tradeCount === 1 ? 'trade' : 'trades'}.`
          : 'Still reading older trades.'}{' '}
        Amounts are TON in or out of the curve, before the 2% fee.
      </p>
      <div className={styles.links}>{tonviewer}</div>
    </section>
  );
}

/** The Graduation Passport: the three stages a launchpad token moves through, read from its on-chain state. */
function Passport({ token }: { token: Token }) {
  const stage = !token.graduated ? 0 : !token.migrated ? 1 : 2;
  const pct = Math.max(0, Math.min(100, token.curveProgress));
  const rows = [
    {
      label: 'On curve',
      text: `Trades on the bonding curve until ${token.curveTargetTon.toLocaleString('en-US')} TON is raised.`,
    },
    {
      label: 'Pool pending',
      text: 'Target reached. The STON.fi pool opens once anyone sends one transaction.',
    },
    {
      // `migrated` is set when the pool messages are sent, before STON.fi confirms them (docs/SECURITY.md #41), and the
      // app does not read pool reserves yet, so this stage says the creation was sent, never that the pool is verified.
      label: 'Pool creation sent',
      text: 'The contract sent the STON.fi pool creation and the LP burn. Check the pool on STON.fi before trading.',
    },
  ];
  return (
    <section className={`panel ${styles.passport}`} aria-label="Graduation Passport">
      <Artwork scene="trophy" inset />
      <p className="panel-title">Graduation Passport</p>
      <p className="panel-sub">Verify liquidity on STON.fi before DEX trading.</p>
      <ol className={styles.passSteps}>
        {rows.map((r, i) => (
          <li
            key={r.label}
            className={`${styles.passStep} ${i === stage ? styles.passCurrent : ''} ${i < stage ? styles.passDone : ''}`}
            aria-current={i === stage ? 'step' : undefined}
          >
            <span className={styles.passDot} aria-hidden />
            <span className={styles.passBody}>
              <strong>{r.label}</strong>
              <span className={styles.passText}>{r.text}</span>
              {i === 0 && stage === 0 && (
                <>
                  <span className="bar" role="progressbar" aria-label="Raised toward graduation" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
                    <span style={{ width: `${pct}%` }} />
                  </span>
                  <span className={`${styles.passText} num`}>
                    {token.curveRaisedTon.toLocaleString('en-US', { maximumFractionDigits: 2 })} / {token.curveTargetTon.toLocaleString('en-US')} TON raised
                  </span>
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Facts about the token and the launchpad rules it trades under. Nothing here is an audit or a rating. */
function Checks({
  token,
  tonviewerUrl,
  dexscreenerUrl,
  stonfiUrl,
  poolOpen,
}: {
  token: Token;
  tonviewerUrl: string;
  dexscreenerUrl: string;
  stonfiUrl: string;
  poolOpen: boolean;
}) {
  const launchpad = token.source === 'launchpad';
  return (
    <section className={`panel ${styles.checks}`} aria-label="Checks">
      <p className="panel-title">
        <IconShield size={16} /> Facts, not a rating
      </p>
      {launchpad ? (
        <>
          <SummaryRow label="Trade fee" value={`${CONFIG.tradeFeePercent}% of each trade`} />
          <SummaryRow
            label="Fee split"
            value={`${CONFIG.creatorFeeShare}% creator / ${CONFIG.platformFeeShare}% platform`}
          />
          <SummaryRow
            label="With a referrer"
            value={`${CONFIG.creatorFeeShare}% / ${CONFIG.platformFeeShare - CONFIG.referrerFeeShare}% / ${CONFIG.referrerFeeShare}% referrer`}
          />
          <SummaryRow label="Graduation target" value={`${CONFIG.graduationTarget.toLocaleString('en-US')} TON`} />
          <SummaryRow
            label="Raised"
            value={`${token.curveRaisedTon.toLocaleString('en-US', { maximumFractionDigits: 2 })} TON`}
          />
          <SummaryRow label="Trades" value={token.tradeCount != null ? token.tradeCount.toLocaleString('en-US') : '—'} />
          <SummaryRow label="LP at graduation" value="Burned by the contract" />
        </>
      ) : (
        <p className="panel-sub">Not a launchpad token, so launchpad fees and graduation do not apply.</p>
      )}
      {token.creator && (
        <SummaryRow
          label="Creator"
          value={
            <a href={explorerUrl(token.creator)} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
              {shortAddress(walletDisplayAddress(token.creator))} <IconExternal size={12} />
            </a>
          }
        />
      )}
      <div className={styles.links}>
        <a href={tonviewerUrl} target="_blank" rel="noopener noreferrer" className="chip">
          Tonviewer <IconExternal size={13} />
        </a>
        <a href={dexscreenerUrl} target="_blank" rel="noopener noreferrer" className="chip">
          DexScreener <IconExternal size={13} />
        </a>
        {token.graduated && poolOpen && (
          <a href={stonfiUrl} target="_blank" rel="noopener noreferrer" className="chip">
            STON.fi <IconExternal size={13} />
          </a>
        )}
      </div>
    </section>
  );
}

function shortAddress(a: string): string {
  return a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}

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
    <div className="panel panel--glow" role="status" style={{ display: 'grid', gap: 8 }}>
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
