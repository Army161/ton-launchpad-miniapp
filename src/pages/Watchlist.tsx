import { Address } from '@ton/core';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconBell, IconBookmark, IconPeople } from '../components/Icons';
import { TokenCard, TokenCardSkeleton, type TokenCardData } from '../components/TokenCard';
import { AppHeader, EmptyState, Segmented } from '../components/ui';
import type { TokenView } from '../lib/launchpadApi';
import { cardFromView } from '../lib/tokenCards';
import { useLaunchpadList } from '../lib/useLaunchpadList';
import { watchedTokens, watchedWallets } from '../lib/watchlist';
import styles from './Hub.module.css';
import { WatchedWallets } from './WatchedWallets';

type Tab = 'tokens' | 'wallets' | 'alerts';

function rawOf(address: string): string {
  try {
    return Address.parse(address).toRawString();
  } catch {
    return address;
  }
}

export function Watchlist() {
  const [tab, setTab] = useState<Tab>('tokens');
  const saved = watchedTokens.use();
  const wallets = watchedWallets.use();
  const list = useLaunchpadList();

  // Saved tokens with live launchpad data where the list has them; otherwise the card saved with the bookmark.
  const cards = useMemo<TokenCardData[]>(() => {
    const byRaw = new Map<string, TokenView>(list.tokens.map((t) => [rawOf(t.address), t]));
    return saved.map((w) => {
      const live = byRaw.get(rawOf(w.id));
      if (live) return cardFromView(live);
      return {
        id: w.id,
        name: w.name,
        ticker: w.ticker,
        imageUrl: w.imageUrl,
        status: list.state === 'loading' ? 'Loading…' : 'Saved token',
      };
    });
  }, [saved, list.tokens, list.state]);

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene={tab === 'alerts' ? 'falcon' : tab === 'wallets' ? 'links' : 'panther'} title="Watch &" accent="Track" stack subtitle="Tokens and wallets you follow, saved on this device." />

      <Segmented<Tab>
        label="Watchlist view"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tokens', label: `Tokens${saved.length ? ` · ${saved.length}` : ''}` },
          { value: 'wallets', label: `Wallets${wallets.length ? ` · ${wallets.length}` : ''}` },
          { value: 'alerts', label: 'Alerts' },
        ]}
      />

      {tab === 'tokens' &&
        (saved.length === 0 ? (
          <EmptyState
            icon={<IconBookmark size={26} />}
            title="Nothing saved yet."
            text="Tap the bookmark on any token to keep it here."
          >
            <Link to="/" className="btn-primary">
              Browse Discover
            </Link>
          </EmptyState>
        ) : (
          <section className={`${styles.list} ${styles.twoCol}`} aria-label="Saved tokens">
            {list.state === 'loading' && cards.length === 0 ? <TokenCardSkeleton /> : cards.map((c) => <TokenCard key={c.id} token={c} />)}
          </section>
        ))}

      {tab === 'wallets' && <WatchedWallets />}

      {tab === 'alerts' && (
        <>
          <p className="notice" role="status">
            Alerts are planned. Nothing here sends notifications yet, so nothing can be missed by relying on it.
          </p>
          <section className={`panel ${styles.plannedCard}`} aria-label="New alert">
            <div className={styles.cardHead}>
              <div className={styles.cardTitle}>
                <IconBell size={18} /> New alert
              </div>
              <span className="planned">Planned</span>
            </div>
            <div className={styles.fakeField}>
              Token or wallet <span className="planned">Planned</span>
            </div>
            <div className={styles.fakeField}>
              When price, curve progress or a wallet trade changes <span className="planned">Planned</span>
            </div>
            <button type="button" className="btn-primary" disabled style={{ marginTop: 12, width: '100%' }}>
              Create alert
            </button>
          </section>
          <section className={`panel ${styles.plannedCard}`} aria-label="Community watch rooms">
            <div className={styles.cardHead}>
              <div>
                <div className={styles.cardTitle}>
                  <IconPeople size={18} /> Community watch rooms
                </div>
                <div className={styles.cardSub}>Shared watchlists for a Telegram group or channel.</div>
              </div>
              <span className="planned">Planned</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
