import { useState, type FormEvent } from 'react';
import { IconExternal, IconPlus } from '../components/Icons';
import { useToast } from '../context/ToastContext';
import { explorerUrl } from '../lib/config';
import { formatTon } from '../lib/contracts';
import { useTonBalance } from '../lib/useTonBalance';
import { addWatchedWallet, removeWatchedWallet, WALLET_LABEL_MAX, watchedWallets, type WatchedWallet } from '../lib/watchlist';
import styles from './Hub.module.css';

function short(address: string): string {
  return address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-6)}` : address;
}

/** One saved wallet: its label, its TON balance read live (a dash when unknown), a Tonviewer link and Remove. */
function WalletRow({ wallet }: { wallet: WatchedWallet }) {
  const { balance, loading } = useTonBalance(wallet.address);
  const { showToast } = useToast();
  const remove = () => {
    if (!removeWatchedWallet(wallet.address)) showToast('This device would not save the change.');
  };
  return (
    <div className={`panel ${styles.row}`}>
      <div className={styles.rowMain}>
        <div className={styles.rowTitle}>
          {wallet.label || short(wallet.address)}
          <span className="pill pill--muted">Watch-only</span>
        </div>
        <div className={styles.rowSub}>{short(wallet.address)}</div>
        <div className={styles.rowActions}>
          <a className="btn-ghost btn-sm" href={explorerUrl(wallet.address)} target="_blank" rel="noreferrer">
            Tonviewer <IconExternal size={14} />
          </a>
          <button type="button" className="btn-ghost btn-sm" onClick={remove}>
            Remove
          </button>
        </div>
      </div>
      <div className={styles.rowEnd}>
        <span className="num">{loading ? '…' : balance === null ? '—' : formatTon(balance)}</span>
        <span className={styles.rowEndSub}>TON</span>
      </div>
    </div>
  );
}

/**
 * Watch-only wallets, kept on this device. Adding one never asks for a signature or a key: only a public address is
 * stored, and its balance is read from the public network.
 */
export function WatchedWallets({ heading = true }: { heading?: boolean }) {
  const wallets = watchedWallets.use();
  const [adding, setAdding] = useState(false);
  const [address, setAddress] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const { showToast } = useToast();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = addWatchedWallet(address, label);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAddress('');
    setLabel('');
    setError('');
    setAdding(false);
    showToast('Wallet added to your watch list');
  };

  return (
    <section className={styles.list} aria-label="Watch-only wallets">
      {heading && (
        <div className={styles.cardHead}>
          <div>
            <div className={styles.cardTitle}>Watch-only wallets</div>
            <div className={styles.cardSub}>Follow any TON address. Nothing is signed and no key is stored.</div>
          </div>
          {!adding && (
            <button type="button" className="btn-secondary btn-sm" onClick={() => setAdding(true)}>
              <IconPlus size={16} /> Add address
            </button>
          )}
        </div>
      )}
      {!heading && !adding && (
        <button type="button" className={`btn-secondary btn-sm ${styles.linkBtn}`} onClick={() => setAdding(true)}>
          <IconPlus size={16} /> Add address
        </button>
      )}
      {adding && (
        <form className={`panel ${styles.form}`} onSubmit={submit} style={{ padding: 14 }}>
          <label className={styles.fieldGroup}>
            <span className="field-label">TON address</span>
            <input
              className="input"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setError('');
              }}
              placeholder="UQ… or EQ…"
              autoComplete="off"
              spellCheck={false}
              required
            />
          </label>
          <label className={styles.fieldGroup}>
            <span className="field-label">Label (optional)</span>
            <input
              className="input"
              value={label}
              maxLength={WALLET_LABEL_MAX}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Team treasury"
              autoComplete="off"
            />
          </label>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="btn-row">
            <button type="button" className="btn-ghost" onClick={() => { setAdding(false); setError(''); }}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save wallet
            </button>
          </div>
        </form>
      )}
      {wallets.length === 0 && !adding ? (
        <p className={styles.none}>No watch-only wallets yet.</p>
      ) : (
        wallets.map((w) => <WalletRow key={w.address} wallet={w} />)
      )}
    </section>
  );
}
