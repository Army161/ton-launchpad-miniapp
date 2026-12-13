import { Artwork } from '../components/Artwork';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConnectButton } from '../components/ConnectButton';
import { IconExternal, IconReceipt, IconTon, IconWallet } from '../components/Icons';
import { TokenAvatar } from '../components/TokenAvatar';
import { AppHeader, EmptyState, Segmented } from '../components/ui';
import { useWallet } from '../context/WalletContext';
import { CONFIG, explorerUrl } from '../lib/config';
import { formatTon } from '../lib/contracts';
import { buildHoldings, formatTonValue, launchedNotHeld, portfolioTotal, type Holding } from '../lib/portfolio';
import { fetchWalletJettons, type JettonBalance } from '../lib/tonapi';
import { useLaunchpadList } from '../lib/useLaunchpadList';
import { usePendingList } from '../lib/usePendingList';
import { useTonBalance } from '../lib/useTonBalance';
import styles from './Hub.module.css';

type Tab = 'holdings' | 'activity' | 'earnings';

/** The wallet's jettons from TonAPI: null while loading, 'error' when they could not be read (never an empty wallet). */
function useJettons(address: string | null) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ key: string; jettons: JettonBalance[] | 'error' } | null>(null);
  const key = address ? `${address}#${tick}` : null;
  useEffect(() => {
    if (!address) return;
    let off = false;
    const k = `${address}#${tick}`;
    fetchWalletJettons(address).then((jettons) => {
      if (!off) setResult({ key: k, jettons: jettons ?? 'error' });
    });
    return () => {
      off = true;
    };
  }, [address, tick]);
  const current = key && result?.key === key ? result.jettons : null;
  return { jettons: current, retry: () => setTick((t) => t + 1) };
}

function HoldingRow({ h, listDown = false }: { h: Holding; listDown?: boolean }) {
  return (
    <Link to={`/token/${h.id}`} className={`panel ${styles.row}`}>
      <TokenAvatar label={h.symbol || h.name} imageUrl={h.image} size={40} />
      <div className={styles.rowMain}>
        <div className={styles.rowTitle}>
          {h.name}
          {h.createdByYou && <span className="pill">Launched by you</span>}
        </div>
        <div className={styles.rowSub}>
          {h.amount} {h.symbol ? `$${h.symbol}` : ''}
          {h.launchpad?.graduated ? ' · Graduated' : ''}
        </div>
      </div>
      <div className={styles.rowEnd}>
        <span className="num">{h.valueTon === null ? '—' : formatTonValue(h.valueTon)}</span>
        <span className={styles.rowEndSub}>{h.valueTon !== null ? 'TON, est.' : listDown ? 'Price unavailable' : 'No curve price'}</span>
      </div>
    </Link>
  );
}

export function Portfolio() {
  const { connected, address, connect } = useWallet();
  const [tab, setTab] = useState<Tab>('holdings');
  const { balance, loading: balanceLoading, refresh: refreshBalance } = useTonBalance(connected ? address : null);
  const { jettons, retry } = useJettons(connected ? address : null);
  const list = useLaunchpadList();
  const tokens = list.tokens;
  const listDown = list.state === 'error';
  const balanceFailed = connected && !balanceLoading && balance === null;
  const pending = usePendingList(connected ? address : null);

  const holdings = useMemo<Holding[] | null>(
    () => (Array.isArray(jettons) ? buildHoldings(jettons, tokens, address) : null),
    [jettons, tokens, address],
  );
  const total = portfolioTotal(balance, holdings);
  // Known launches stay visible even when the wallet's tokens could not be read; their holding is then unknown.
  const launched = useMemo(() => launchedNotHeld(tokens, holdings ?? [], address), [tokens, holdings, address]);

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene={tab === 'activity' ? 'lens' : tab === 'earnings' ? 'plane' : 'vault'} title="My" accent="Portfolio" action={<ConnectButton />} subtitle="Your positions on TON, read live from your wallet." />

      <Segmented<Tab>
        label="Portfolio view"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'holdings', label: 'Holdings' },
          { value: 'activity', label: 'Activity' },
          { value: 'earnings', label: 'Earnings' },
        ]}
      />

      <section className="panel panel--glow" aria-label="Total value">
        <span className="caps-label">Total value</span>
        <div className={styles.bigValue}>
          <span className="num">{total && total.valueTon !== null ? formatTonValue(total.valueTon) : '—'}</span>
          <span className={styles.bigUnit}>TON</span>
        </div>
        <div className={styles.statGrid}>
          <div className={styles.stat}>
            <span className="caps-label">Realized P&amp;L</span>
            <div className={styles.statValue}>—</div>
          </div>
          <div className={styles.stat}>
            <span className="caps-label">Unrealized P&amp;L</span>
            <div className={styles.statValue}>—</div>
          </div>
        </div>
        <p className={styles.note}>
          {total
            ? total.valueTon !== null
              ? 'TON balance plus launchpad tokens at their bonding-curve price. P&L needs your buy prices, which this app does not track yet.'
              : `${total.unpriced} token${total.unpriced === 1 ? ' has' : 's have'} no curve price, so the total is unknown. TON plus priced tokens: ${formatTonValue(total.knownTon)} TON. P&L needs your buy prices, which this app does not track yet.`
            : !connected
              ? 'Connect a wallet to see your total. P&L needs your buy prices, which this app does not track yet.'
              : balanceFailed || jettons === 'error'
                ? 'Your wallet could not be read right now, so the total is unknown. Try again below.'
                : 'Reading your wallet…'}
        </p>
      </section>

      {!connected ? (
        <EmptyState
          icon={<IconWallet size={26} />}
          title="Your positions, in one place."
          text="Connect your TON wallet to see your TON, the tokens you hold, and the ones you launched."
        >
          <button type="button" className="btn-primary" onClick={connect}>
            Connect wallet
          </button>
        </EmptyState>
      ) : tab === 'holdings' ? (
        <section className={styles.list} aria-label="Holdings">
          <div className={`panel ${styles.row}`}>
            <span style={{ display: 'inline-flex', color: 'var(--highlight)' }}>
              <IconTon size={40} />
            </span>
            <div className={styles.rowMain}>
              <div className={styles.rowTitle}>Toncoin</div>
              <div className={styles.rowSub}>TON · {CONFIG.network === 'mainnet' ? 'Mainnet' : 'Testnet'}</div>
            </div>
            <div className={styles.rowEnd}>
              <span className="num">{balanceLoading ? '…' : balance === null ? '—' : formatTon(balance)}</span>
              <span className={styles.rowEndSub}>TON</span>
            </div>
          </div>
          {balanceFailed && (
            <div className="notice notice--error" role="alert">
              <span style={{ flex: 1 }}>Your TON balance could not be read right now. This is not a zero balance.</span>
              <button type="button" className="btn-secondary btn-sm" onClick={refreshBalance}>
                Try again
              </button>
            </div>
          )}
          {listDown && (
            <div className="notice notice--error" role="alert">
              <span style={{ flex: 1 }}>
                Launchpad prices could not be loaded, so curve prices and your launches are missing for now.
              </span>
              <button type="button" className="btn-secondary btn-sm" onClick={list.retry}>
                Try again
              </button>
            </div>
          )}
          {jettons === 'error' ? (
            <div className="notice notice--error" role="alert">
              <span style={{ flex: 1 }}>Your tokens could not be read right now. This is not an empty wallet.</span>
              <button type="button" className="btn-secondary btn-sm" onClick={retry}>
                Try again
              </button>
            </div>
          ) : holdings === null ? (
            <p className={`${styles.none} loading-pulse`}>Reading your tokens…</p>
          ) : holdings.length === 0 ? (
            <p className={styles.none}>
              No tokens in this wallet yet. <Link to="/">Find one on Discover</Link>.
            </p>
          ) : (
            holdings.map((h) => <HoldingRow key={h.id} h={h} listDown={listDown} />)
          )}
          {launched.length > 0 && (
            <>
              <Artwork inset scene="moon" />
              <span className="caps-label">{holdings ? 'Launched by you, not held' : 'Launched by you'}</span>
              {launched.map((t) => (
                <Link key={t.address} to={`/token/${t.address}`} className={`panel ${styles.row}`}>
                  <TokenAvatar label={t.symbol || t.name} imageUrl={t.image} size={40} />
                  <div className={styles.rowMain}>
                    <div className={styles.rowTitle}>
                      {t.name}
                      <span className="pill">Launched by you</span>
                    </div>
                    <div className={styles.rowSub}>
                      {t.symbol ? `$${t.symbol}` : ''}
                      {t.graduated ? ' · Graduated' : ''}
                    </div>
                  </div>
                  <div className={styles.rowEnd}>
                    <span className="num">{holdings ? '0' : '—'}</span>
                    <span className={styles.rowEndSub}>held</span>
                  </div>
                </Link>
              ))}
            </>
          )}
        </section>
      ) : tab === 'activity' ? (
        <section className={styles.list} aria-label="Activity">
          {pending.length > 0 ? (
            <Link to="/orders" className={`panel ${styles.row}`}>
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>
                  {pending.length} trade{pending.length === 1 ? '' : 's'} waiting to settle
                </div>
                <div className={styles.rowSub}>Open the Order Center to check them.</div>
              </div>
              <span className="pill pill--warn">Pending</span>
            </Link>
          ) : (
            <p className={styles.none}>No pending trades from this device.</p>
          )}
          {address && (
            <a className={`panel ${styles.row}`} href={explorerUrl(address)} target="_blank" rel="noreferrer">
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>Full history on Tonviewer</div>
                <div className={styles.rowSub}>Every transaction this wallet made, from the public chain.</div>
              </div>
              <IconExternal size={18} />
            </a>
          )}
        </section>
      ) : (
        <section className="panel" aria-label="Creator and referral earnings">
          <div className={styles.cardHead}>
            <div>
              <div className={styles.cardTitle}>Creator &amp; referral earnings</div>
              <div className={styles.cardSub}>
                Creators get {CONFIG.creatorFeeShare}% of each {CONFIG.tradeFeePercent}% trade fee; referrers {CONFIG.referrerFeeShare}%. Fees are paid
                straight to your wallet with every trade.
              </div>
            </div>
          </div>
          <div className={styles.statGrid}>
            <div className={styles.stat}>
              <span className="caps-label">Received</span>
              <div className={styles.statValue}>— TON</div>
            </div>
            <div className={styles.stat}>
              <span className="caps-label">Pending</span>
              <div className={styles.statValue}>None</div>
              <span className={styles.rowEndSub}>Paid with each trade</span>
            </div>
          </div>
          <p className={styles.note}>A running total needs an indexer this app does not have yet. Each fee payment is on-chain and listed on Tonviewer.</p>
          {address && (
            <a className="btn-secondary" href={explorerUrl(address)} target="_blank" rel="noreferrer" style={{ marginTop: 12 }}>
              <IconReceipt size={18} /> View fee receipts
            </a>
          )}
        </section>
      )}
    </div>
  );
}
