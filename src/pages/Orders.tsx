import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconExternal, IconInfo, IconReceipt, IconShield } from '../components/Icons';
import { AppHeader, EmptyState, MenuRow, Segmented, Sheet, Stepper } from '../components/ui';
import { useWallet } from '../context/WalletContext';
import { explorerUrl } from '../lib/config';
import { formatTon } from '../lib/contracts';
import { removePendingTrade, type PendingTrade } from '../lib/pendingTrades';
import { usePendingList } from '../lib/usePendingList';
import { STALE_AFTER_MS } from '../lib/usePendingTrades';
import styles from './Hub.module.css';

type Tab = 'pending' | 'history' | 'automation';

type Health = {
  network?: string;
  factoryConfigured?: boolean;
  telegramAuthConfigured?: boolean;
};

const shortAddr = (a: string) => (a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

/** The clock, re-read every 30 s, so a trade turns stale without a reload. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function tonText(nano: string): string {
  try {
    return `${formatTon(BigInt(nano))} TON`;
  } catch {
    return '—';
  }
}

function PendingCard({ trade, now }: { trade: PendingTrade; now: number }) {
  const stale = now - trade.createdAt > STALE_AFTER_MS;
  const minutes = Math.max(0, Math.round((now - trade.createdAt) / 60_000));
  return (
    <div className={`panel ${styles.trade}`}>
      <div className={styles.tradeTop}>
        <div className={styles.rowMain}>
          <div className={styles.rowTitle}>
            {trade.kind === 'buy' ? 'Buy' : 'Sell'} {shortAddr(trade.token)}
          </div>
          <div className={styles.rowSub}>
            {minutes < 1 ? 'Just now' : `${minutes} min ago`}
            {stale ? ' · taking longer than usual' : ''}
          </div>
        </div>
        <div className={`num ${styles.rowEnd}`}>
          {trade.kind === 'buy' ? tonText(trade.tonAmount) : `≈ ${tonText(trade.tonAmount)}`}
        </div>
      </div>
      <Stepper
        label="Trade progress"
        steps={[
          { label: 'Signed', state: 'done' },
          { label: 'On chain', state: 'current' },
          { label: 'Settled', state: 'todo' },
        ]}
      />
      <div className="btn-row">
        <Link to={`/${trade.kind}/${trade.token}`} className="btn-secondary btn-sm">
          Check status
        </Link>
        {stale && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => removePendingTrade(trade.id)}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

/** Order center: trades this device sent that the chain has not settled yet, the full history link, and planned automation. */
export function Orders() {
  const { connected, address, connect } = useWallet();
  const [tab, setTab] = useState<Tab>('pending');
  const [helpOpen, setHelpOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [health, setHealth] = useState<Health | 'error' | null>(null);
  const [statusTry, setStatusTry] = useState(0);
  const pending = usePendingList(connected ? address : null);
  const now = useNow();

  useEffect(() => {
    if (!statusOpen) return;
    let off = false;
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<Health>) : Promise.reject(new Error(String(r.status)))))
      .then((h) => {
        if (!off) setHealth(h);
      })
      .catch(() => {
        if (!off) setHealth('error');
      });
    return () => {
      off = true;
    };
  }, [statusOpen, statusTry]);

  function openStatus() {
    setHealth(null);
    setStatusOpen(true);
    setStatusTry((n) => n + 1);
  }

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene={tab === 'history' ? 'pen' : 'watch'} title="Order" accent="Center" back="/profile" />

      <Segmented<Tab>
        label="Orders"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: `Pending${pending.length ? ` (${pending.length})` : ''}` },
          { value: 'history', label: 'History' },
          { value: 'automation', label: 'Automation' },
        ]}
      />

      {tab === 'pending' &&
        (!connected ? (
          <EmptyState icon={<IconReceipt size={28} />} title="No wallet connected." text="Connect a wallet to see the trades it is waiting on.">
            <button type="button" className="btn-primary" onClick={connect}>
              Connect wallet
            </button>
          </EmptyState>
        ) : pending.length === 0 ? (
          <EmptyState icon={<IconReceipt size={28} />} title="No pending transactions." text="Trades you sign from this device show here for up to 24 hours, until you check them against the chain on their trade page." />
        ) : (
          <div className={styles.list}>
            {pending.map((t) => (
              <PendingCard key={t.id} trade={t} now={now} />
            ))}
            <p className={styles.note}>Only trades sent from this device are listed. This page does not read the chain itself: open a trade to check whether it settled.</p>
          </div>
        ))}

      {tab === 'history' && (
        <div className="panel">
          <div className={styles.cardTitle}>Trade history</div>
          <p className={styles.cardSub}>
            Every buy, sell and transfer is recorded on chain. Tonviewer shows the full, verified list for your wallet.
          </p>
          {connected && address ? (
            <a className={`btn-secondary ${styles.linkBtn}`} style={{ marginTop: 12 }} href={explorerUrl(address)} target="_blank" rel="noreferrer">
              Open on Tonviewer <IconExternal size={16} />
            </a>
          ) : (
            <button type="button" className="btn-primary" style={{ marginTop: 12 }} onClick={connect}>
              Connect wallet
            </button>
          )}
        </div>
      )}

      {tab === 'automation' && (
        <div className={`panel ${styles.plannedCard}`}>
          <div className={styles.cardHead}>
            <div className={styles.cardTitle}>Automation preview</div>
            <span className="pill pill--muted">Proposed</span>
          </div>
          <p className={styles.cardSub}>Nothing here runs yet. No orders are placed for you and none are stored.</p>
          {['Limit orders', 'Take profit', 'Stop loss', 'Recurring buys'].map((name) => (
            <div key={name} className={styles.plannedRow}>
              <span>{name}</span>
              <span className="planned">Planned</span>
            </div>
          ))}
          <button type="button" className="btn-secondary" style={{ marginTop: 12 }} disabled>
            Not available yet
          </button>
        </div>
      )}

      <div className="menu">
        <MenuRow icon={<IconInfo size={20} />} label="Transaction help" sub="Signing, settling and bounces" onClick={() => setHelpOpen(true)} />
        <MenuRow icon={<IconShield size={20} />} label="Network status" sub="Live check of the launchpad server" onClick={openStatus} />
      </div>

      <Sheet open={helpOpen} title="Transaction help" onClose={() => setHelpOpen(false)}>
        <div className={styles.list}>
          <p>
            <strong>Signed.</strong> Your wallet approved the trade and sent it. Nothing more is needed from you.
          </p>
          <p>
            <strong>On chain.</strong> TON usually settles a trade in a few seconds, sometimes up to a minute when the network is busy.
          </p>
          <p>
            <strong>Bounced.</strong> If the price moved past your slippage limit or the trade could not be paid, the contract sends your TON
            or tokens back, minus network fees.
          </p>
          <p>
            <strong>Dismiss.</strong> After 10 minutes you can clear a trade from this list. That only hides it here; check Tonviewer for what
            really happened.
          </p>
        </div>
      </Sheet>

      <Sheet scene="shield" open={statusOpen} title="Network status" onClose={() => setStatusOpen(false)}>
        {health === null ? (
          <p className="muted loading-pulse">Checking…</p>
        ) : health === 'error' ? (
          <div className="notice notice--error" role="alert">
            The launchpad server did not answer. Trading may still work, since trades go straight to the chain.
            <button type="button" className="btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={openStatus}>
              Try again
            </button>
          </div>
        ) : (
          <div className={styles.list}>
            <div className={styles.plannedRow}>
              <span>Network</span>
              <span className="pill pill--ok">{health.network ?? 'unknown'}</span>
            </div>
            <div className={styles.plannedRow}>
              <span>Launch factory</span>
              <span className={`pill ${health.factoryConfigured ? 'pill--ok' : 'pill--warn'}`}>
                {health.factoryConfigured ? 'Configured' : 'Not configured'}
              </span>
            </div>
            <div className={styles.plannedRow}>
              <span>Telegram sign-in</span>
              <span className={`pill ${health.telegramAuthConfigured ? 'pill--ok' : 'pill--warn'}`}>
                {health.telegramAuthConfigured ? 'Configured' : 'Not configured'}
              </span>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
