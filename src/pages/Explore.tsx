import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandHero } from '../components/Brand';
import { ConnectButton } from '../components/ConnectButton';
import { TokenAvatar } from '../components/TokenAvatar';
import { launchpadToToken, registerLiveTokens } from '../data/tokens';
import { spotPriceTon } from '../lib/contracts';
import { exploreTokens, type ExploreSort, type ExploreStatus } from '../lib/explore';
import { formatTonPrice } from '../lib/format';
import { fetchLaunchpadTokens, type TokenView } from '../lib/launchpadApi';
import { MiniCurve } from './Home';
import homeStyles from './Home.module.css';
import styles from './Explore.module.css';

const COLORS = ['#30A1F5', '#F5A623', '#3DDC84', '#FF8C42', '#8B95A5', '#E05CFF', '#FF5C72', '#50E3C2'];

/** Search, filter and sort every token launched on this launchpad. */
export function Explore() {
  const [tokens, setTokens] = useState<TokenView[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'partial' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<ExploreStatus>('all');
  const [sort, setSort] = useState<ExploreSort>('newest');

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    fetchLaunchpadTokens().then((list) => {
      if (cancelled) return;
      // A failed list must not read as "no tokens yet".
      if (list.status === 'error' || (list.partial && list.tokens.length === 0)) {
        setTokens([]);
        setState('error');
        return;
      }
      registerLiveTokens(list.tokens.map(launchpadToToken));
      setTokens(list.tokens);
      setState(list.partial ? 'partial' : 'ok');
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const results = useMemo(() => exploreTokens(tokens, { text, status, sort }), [tokens, text, status, sort]);
  // Colours follow the API order, so a token keeps its colour whatever the sort.
  const colorOf = useMemo(() => new Map(tokens.map((t, i) => [t.address, COLORS[i % COLORS.length]])), [tokens]);

  return (
    <div className={`page ${styles.page}`}>
      <BrandHero
        title="Explore"
        accent="Tokens"
        aside={<ConnectButton compact />}
        subtitle="Search every token launched here, by name, ticker or address."
      />

      <label className="field-label" htmlFor="explore-search">
        Search
        <input
          id="explore-search"
          className={`input ${styles.search}`}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Name, $TICKER or address"
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <div className={styles.controls}>
        <label className={`field-label ${styles.control}`}>
          Show
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as ExploreStatus)}>
            <option value="all">All tokens</option>
            <option value="curve">On the curve</option>
            <option value="graduated">Graduated</option>
          </select>
        </label>
        <label className={`field-label ${styles.control}`}>
          Sort by
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value as ExploreSort)}>
            <option value="newest">Newest</option>
            <option value="progress">Closest to graduation</option>
            <option value="raised">Most TON raised</option>
            <option value="trades">Most trades</option>
          </select>
        </label>
      </div>

      {state === 'loading' ? (
        <p className="muted loading-pulse">Loading tokens...</p>
      ) : state === 'error' ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 32 }}>
          <p className="muted" style={{ textAlign: 'center' }}>Could not load tokens. Try again shortly.</p>
          <button type="button" className="btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {state === 'partial' && (
            <div className={styles.partial} role="status">
              <span className="muted">Some tokens could not be loaded right now.</span>
              <button type="button" className="btn-ghost" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </div>
          )}
          {tokens.length === 0 ? (
            <p className={homeStyles.empty}>No tokens launched yet. Be the first to launch!</p>
          ) : results.length === 0 ? (
            <p className={homeStyles.empty}>No tokens match your search.</p>
          ) : (
            <>
              <p className={styles.count} aria-live="polite">
                {results.length} of {tokens.length} token{tokens.length === 1 ? '' : 's'}
              </p>
              <div className={homeStyles.list}>
                {results.map((t) => {
                  const price = spotPriceTon({ virtualTon: BigInt(t.virtualTon), virtualTokens: BigInt(t.virtualTokens) });
                  return (
                    <Link key={t.address} to={`/token/${t.address}`} className={homeStyles.row}>
                      <div className={homeStyles.rowTop}>
                        <span className={homeStyles.avatarRing}>
                          <TokenAvatar emoji="🚀" color={colorOf.get(t.address) ?? COLORS[0]} size={44} imageUrl={t.image || undefined} />
                        </span>
                        <div className={homeStyles.rowMain}>
                          <strong className={homeStyles.rowName}>{t.name || 'Unnamed'}</strong>
                          <span className={homeStyles.rowTicker}>${t.symbol || '???'}</span>
                        </div>
                      </div>
                      <div className={homeStyles.rowPrice}>
                        <span>{price ? formatTonPrice(price) : t.graduated ? 'Graduated' : 'Bonding curve'}</span>
                        <span className="muted">
                          {t.tradeCount} trade{t.tradeCount === 1 ? '' : 's'}
                        </span>
                      </div>
                      {t.graduated ? (
                        <span className={homeStyles.gradTag}>STON.fi</span>
                      ) : (
                        <MiniCurve progress={Math.min(100, t.progressBps / 100)} />
                      )}
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
