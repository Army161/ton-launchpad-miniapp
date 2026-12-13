import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconCopy, IconExternal, IconEye, IconReceipt, IconReceive, IconSend, IconShield, IconTon, IconWallet } from '../components/Icons';
import { TokenAvatar } from '../components/TokenAvatar';
import { AppHeader, EmptyState, MenuRow, Segmented, Sheet } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { CONFIG, explorerUrl, walletDisplayAddress } from '../lib/config';
import { formatTon, formatUnits } from '../lib/contracts';
import { checkSend, SEND_FEE_RESERVE } from '../lib/send';
import { fetchWalletJettons, type JettonBalance } from '../lib/tonapi';
import { usePendingList } from '../lib/usePendingList';
import { useTonBalance } from '../lib/useTonBalance';
import { WatchedWallets } from './WatchedWallets';
import styles from './Hub.module.css';

type Tab = 'assets' | 'activity' | 'watched';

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
  return { jettons: key && result?.key === key ? result.jettons : null, retry: () => setTick((t) => t + 1) };
}

/** Wallet hub: TON balance, Send and Receive, the wallet's assets, pending activity, and watch-only wallets. */
export function WalletHub() {
  const { connected, address, connect, sendTransaction } = useWallet();
  const { showToast } = useToast();
  const [tab, setTab] = useState<Tab>('assets');
  const [hidden, setHidden] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { balance, loading, refresh } = useTonBalance(connected ? address : null);
  const { jettons, retry } = useJettons(connected ? address : null);
  const pending = usePendingList(connected ? address : null);
  const shownAddress = address ? walletDisplayAddress(address) : '';

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(shownAddress);
      showToast('Address copied');
    } catch {
      showToast('Could not copy. Long-press the address to copy it');
    }
  }

  async function submitSend() {
    const check = checkSend({ to, amount, balance, self: address, testnet: CONFIG.network === 'testnet' });
    if (!check.ok) {
      setSendError(check.error);
      return;
    }
    setSendError(null);
    setSending(true);
    try {
      await sendTransaction({ to: check.to, amount: check.amount.toString() });
      showToast('Sent to your wallet. It settles in a few seconds');
      setSendOpen(false);
      setTo('');
      setAmount('');
      setTimeout(refresh, 8000);
    } catch {
      setSendError('The wallet did not confirm sending. Check your wallet history before trying again.');
    } finally {
      setSending(false);
    }
  }

  const balanceText = hidden ? '••••' : loading ? '…' : balance === null ? '—' : formatTon(balance);

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene={tab === 'activity' ? 'lens' : tab === 'watched' ? 'links' : 'lock'} title="Wallet" accent="Hub" back="/profile" subtitle={CONFIG.network === 'mainnet' ? 'TON Mainnet' : 'TON Testnet'} />

      {!connected || !address ? (
        <EmptyState icon={<IconWallet size={28} />} title="No wallet connected." text="Connect a TON wallet to see your balance, send and receive.">
          <button type="button" className="btn-primary" onClick={connect}>Connect wallet</button>
        </EmptyState>
      ) : (
        <>
          <section className="panel panel--glow">
            <div className={styles.balanceTop}>
              <span className="caps-label">Balance</span>
              <span className="pill">{CONFIG.network === 'mainnet' ? 'Mainnet' : 'Testnet'}</span>
            </div>
            <div className={styles.balanceTop} style={{ marginTop: 6 }}>
              <div className={styles.bigValue}>
                <span className="num">{balanceText}</span>
                <span className={styles.bigUnit}>TON</span>
              </div>
              <button type="button" className={styles.iconBtn} onClick={() => setHidden((h) => !h)} aria-label={hidden ? 'Show balance' : 'Hide balance'} aria-pressed={hidden}>
                <IconEye size={22} />
              </button>
            </div>
            {!loading && balance === null && !hidden && (
              <p className={styles.note}>
                Balance could not be read right now.{' '}
                <button type="button" className="btn-ghost btn-sm" onClick={refresh}>Try again</button>
              </p>
            )}
            <div className={styles.address} style={{ marginTop: 12 }}>{shownAddress}</div>
          </section>

          <div className={styles.actions}>
            <button type="button" className={`btn-primary ${styles.actionBtn}`} onClick={() => { setSendError(null); setSendOpen(true); }}>
              <IconSend size={20} /> Send
            </button>
            <button type="button" className={`btn-secondary ${styles.actionBtn}`} onClick={() => setReceiveOpen(true)}>
              <IconReceive size={20} /> Receive
            </button>
          </div>

          <Segmented<Tab>
            label="Wallet view"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'assets', label: 'Assets' },
              { value: 'activity', label: 'Activity' },
              { value: 'watched', label: 'Watched' },
            ]}
          />

          {tab === 'assets' && (
            <div className={styles.list}>
              <div className={`panel ${styles.row}`}>
                <span className={styles.iconBtn} style={{ margin: 0 }}><IconTon size={28} /></span>
                <div className={styles.rowMain}>
                  <div className={styles.rowTitle}>Toncoin</div>
                  <div className={styles.rowSub}>TON</div>
                </div>
                <div className={styles.rowEnd}><span className="num">{balanceText}</span></div>
              </div>
              {jettons === null && <p className="muted loading-pulse">Loading tokens…</p>}
              {jettons === 'error' && (
                <div className="notice notice--warn">
                  Your tokens could not be read right now. <button type="button" className="btn-ghost btn-sm" onClick={retry}>Try again</button>
                </div>
              )}
              {Array.isArray(jettons) && jettons.length === 0 && <p className={styles.none}>No tokens in this wallet yet.</p>}
              {Array.isArray(jettons) &&
                jettons.map((j) => (
                  <Link key={j.address} to={`/token/${j.address}`} className={`panel ${styles.row}`}>
                    <TokenAvatar label={j.symbol || j.name} imageUrl={j.image} size={40} />
                    <div className={styles.rowMain}>
                      <div className={styles.rowTitle}>{j.name || 'Unnamed token'}</div>
                      <div className={styles.rowSub}>{j.symbol ? `$${j.symbol}` : ''}</div>
                    </div>
                    <div className={styles.rowEnd}>
                      <span className="num">{hidden ? '••••' : formatUnits(BigInt(j.balance), j.decimals, 4)}</span>
                    </div>
                  </Link>
                ))}
            </div>
          )}

          {tab === 'activity' && (
            <section className="panel">
              {pending.length > 0 ? (
                <MenuRow icon={<IconReceipt size={20} />} label={`${pending.length} pending trade${pending.length === 1 ? '' : 's'}`} sub="Waiting for the chain" to="/orders" />
              ) : (
                <p className={styles.none}>No pending trades from this device.</p>
              )}
              <a className={`btn-ghost ${styles.linkBtn}`} href={explorerUrl(address)} target="_blank" rel="noreferrer">
                Full history on Tonviewer <IconExternal size={14} />
              </a>
            </section>
          )}

          {tab === 'watched' && <WatchedWallets heading={false} />}

          <section className="panel">
            <div className="menu">
              <MenuRow icon={<IconWallet size={20} />} label="Address book" trailing={<span className="planned">Planned</span>} />
              <MenuRow icon={<IconShield size={20} />} label="Wallet & privacy" sub="Connection, network and invite link" to="/profile" />
            </div>
          </section>
        </>
      )}

      <Sheet open={receiveOpen} title="Receive TON" onClose={() => setReceiveOpen(false)}>
        <div className={styles.form}>
          <p className="muted">Send only TON or TON tokens to this address{CONFIG.network === 'testnet' ? ' on testnet' : ''}.</p>
          <div className={styles.address}>{shownAddress}</div>
          <div className="btn-row">
            <button type="button" className={`btn-primary ${styles.actionBtn}`} onClick={copyAddress}><IconCopy size={18} /> Copy</button>
            {address && (
              <a className={`btn-secondary ${styles.actionBtn}`} href={explorerUrl(address)} target="_blank" rel="noreferrer">
                Tonviewer <IconExternal size={14} />
              </a>
            )}
          </div>
        </div>
      </Sheet>

      <Sheet scene="plane" open={sendOpen} title="Send TON" onClose={() => setSendOpen(false)}>
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void submitSend();
          }}
        >
          <label className={styles.fieldGroup}>
            <span className="field-label">Recipient address</span>
            <input className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="UQ… or EQ…" autoComplete="off" spellCheck={false} />
          </label>
          <label className={styles.fieldGroup}>
            <span className="field-label">Amount (TON)</span>
            <input className="input num" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0.0" />
          </label>
          <p className="hint">
            Available: {balance === null ? '—' : formatTon(balance)} TON. {formatTon(SEND_FEE_RESERVE)} TON is kept back for the network fee.
          </p>
          {sendError && <p className="field-error">{sendError}</p>}
          <button type="submit" className="btn-primary" disabled={sending}>{sending ? 'Waiting for wallet…' : 'Review in wallet'}</button>
        </form>
      </Sheet>
    </div>
  );
}
