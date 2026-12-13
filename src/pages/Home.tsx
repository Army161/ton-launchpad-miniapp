import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConnectButton } from '../components/ConnectButton';
import { IconBookmark, IconRocket } from '../components/Icons';
import { TokenCard, TokenCardSkeleton, type TokenCardData } from '../components/TokenCard';
import { AppHeader, Chips, EmptyState, ListProblem, SearchField, Segmented } from '../components/ui';
import { liveTokenFromCard, registerLiveTokens } from '../data/tokens';
import { fetchChange24hMap } from '../lib/dexscreener';
import { exploreTokens, type ExploreQuery } from '../lib/explore';
import { formatChange, formatUsdPrice } from '../lib/format';
import { cardFromView } from '../lib/tokenCards';
import { useLaunchpadList } from '../lib/useLaunchpadList';
import { watchedTokens } from '../lib/watchlist';
import styles from './Home.module.css';

const STON_ASSETS = 'https://api.ston.fi/v1/assets';

type StonAsset = {
  contract_address: string;
  display_name?: string;
  symbol?: string;
  dex_usd_price?: string;
  image_url?: string;
  third_party_usd_price?: string;
};

type Market = { id: string; name: string; ticker: string; priceUsd: number; change24h: number | null; imageUrl: string };

type Source = 'launchpad' | 'dex';
type Lens = 'new' | 'near' | 'graduated';

/** The three Discover chips as Explore queries: newest first, closest to graduating, and graduated. */
const LENS_QUERY: Record<Lens, Omit<ExploreQuery, 'text'>> = {
  new: { status: 'all', sort: 'newest' },
  near: { status: 'curve', sort: 'progress' },
  graduated: { status: 'graduated', sort: 'newest' },
};

/** STON.fi's listed assets with a live price, the first 20, with DexScreener's 24h change where it has one. */
function useDexMarkets(enabled: boolean) {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState('loading');
    (async () => {
      try {
        const res = await fetch(STON_ASSETS);
        if (!res.ok) throw new Error(`STON.fi answered ${res.status}`);
        const data = (await res.json()) as { asset_list?: StonAsset[] };
        const list = (data.asset_list ?? [])
          .filter((a) => parseFloat(a.dex_usd_price ?? a.third_party_usd_price ?? '0') > 0 && a.symbol && a.display_name)
          .slice(0, 20);
        const changes = await fetchChange24hMap(list.map((a) => a.contract_address));
        const mapped: Market[] = list.map((a) => ({
          id: a.contract_address,
          name: a.display_name ?? a.symbol ?? '?',
          ticker: (a.symbol ?? '').toUpperCase(),
          priceUsd: parseFloat(a.dex_usd_price ?? a.third_party_usd_price ?? '0'),
          change24h: changes.get(a.contract_address) ?? null,
          imageUrl: a.image_url ?? '',
        }));
        if (cancelled) return;
        registerLiveTokens(mapped.map((m) => liveTokenFromCard({ ...m, color: '#30A1F5' })));
        setMarkets(mapped);
        setState('ok');
      } catch {
        if (!cancelled) {
          setMarkets([]);
          setState('error');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  return { markets, state, retry: () => setAttempt((n) => n + 1) };
}

function marketCard(m: Market): TokenCardData {
  return {
    id: m.id,
    name: m.name,
    ticker: m.ticker,
    imageUrl: m.imageUrl || undefined,
    status: 'STON.fi market',
    aside: (
      <>
        <span className="num">{formatUsdPrice(m.priceUsd)}</span>
        {m.change24h != null ? (
          <span className={`num ${m.change24h >= 0 ? 'positive' : 'negative'}`}>{formatChange(m.change24h)}</span>
        ) : (
          <span className="muted">24h —</span>
        )}
      </>
    ),
  };
}

function matchesMarket(m: Market, text: string): boolean {
  const q = text.trim().replace(/^\$/, '').toLowerCase();
  if (!q) return true;
  return m.name.toLowerCase().includes(q) || m.ticker.toLowerCase().includes(q) || m.id.toLowerCase() === q;
}

/** Discover: the launchpad's home screen. */
export function Home() {
  const [source, setSource] = useState<Source>('launchpad');
  const [lens, setLens] = useState<Lens>('new');
  const [text, setText] = useState('');
  const list = useLaunchpadList();
  const dex = useDexMarkets(source === 'dex');
  const watched = watchedTokens.use();

  const launchpadCards = useMemo(
    () => exploreTokens(list.tokens, { text, ...LENS_QUERY[lens] }).map(cardFromView),
    [list.tokens, text, lens],
  );
  const dexCards = useMemo(() => dex.markets.filter((m) => matchesMarket(m, text)).map(marketCard), [dex.markets, text]);

  const loading = source === 'launchpad' ? list.state === 'loading' : dex.state === 'loading' || dex.state === 'idle';
  const cards = source === 'launchpad' ? launchpadCards : dexCards;
  const hasAny = source === 'launchpad' ? list.tokens.length > 0 : dex.markets.length > 0;

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader title="LAUNCH YOUR" accent="NEXT IDEA" stack action={<ConnectButton />} subtitle="Discover, launch and trade on TON." />

      <Link to="/launch" className={`btn-primary ${styles.launchBtn}`}>
        <IconRocket size={22} />
        Launch token
      </Link>

      <Segmented<Source>
        label="Token source"
        value={source}
        onChange={setSource}
        options={[
          { value: 'launchpad', label: 'Launchpad' },
          { value: 'dex', label: 'DEX markets' },
        ]}
      />

      <SearchField
        value={text}
        onChange={setText}
        label="Search tokens"
        placeholder={source === 'launchpad' ? 'Search tokens, tickers or addresses' : 'Search STON.fi markets'}
      />

      {source === 'launchpad' && (
        <Chips<Lens>
          label="Filter tokens"
          even
          value={lens}
          onChange={setLens}
          options={[
            { value: 'new', label: 'New' },
            { value: 'near', label: 'Near graduation' },
            { value: 'graduated', label: 'Graduated' },
          ]}
        />
      )}

      <section className={styles.list} aria-label={source === 'launchpad' ? 'Launchpad tokens' : 'STON.fi markets'} aria-busy={loading}>
        {source === 'launchpad' && (list.state === 'error' || list.state === 'partial') && (
          <ListProblem state={list.state} onRetry={list.retry} />
        )}
        {source === 'dex' && dex.state === 'error' && (
          <div className="notice notice--error" role="alert">
            <span style={{ flex: 1 }}>Could not load STON.fi markets. Try again shortly.</span>
            <button type="button" className="btn-secondary btn-sm" onClick={dex.retry}>
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <>
            <TokenCardSkeleton />
            <TokenCardSkeleton />
          </>
        ) : cards.length > 0 ? (
          cards.map((c) => <TokenCard key={c.id} token={c} />)
        ) : list.state === 'error' && source === 'launchpad' ? null : dex.state === 'error' && source === 'dex' ? null : hasAny ? (
          <p className={styles.none}>No tokens match. Try another search or filter.</p>
        ) : source === 'launchpad' ? (
          <EmptyState icon={<IconRocket size={30} />} title="No tokens yet" text="Be the first to launch one on TON.">
            <Link to="/launch" className="btn-secondary btn-sm">
              Launch token
            </Link>
          </EmptyState>
        ) : (
          <p className={styles.none}>No STON.fi markets right now.</p>
        )}
      </section>

      {source === 'launchpad' && list.tokens.length > 0 && (
        <Link to="/explore" className={`btn-secondary ${styles.exploreLink}`}>
          Explore all tokens: sort, filter and search
        </Link>
      )}

      {watched.length === 0 && (
        <Link to="/watchlist" className={styles.saveLink}>
          <EmptyState
            icon={<IconBookmark size={34} />}
            title="Save your next discovery"
            text="Build a watchlist to track tokens you're interested in."
          />
        </Link>
      )}
    </div>
  );
}
