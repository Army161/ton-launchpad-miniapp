import { useMemo, useState } from 'react';
import { IconGear } from '../components/Icons';
import { TokenCard, TokenCardSkeleton } from '../components/TokenCard';
import { AppHeader, ListProblem, SearchField, Segmented, Sheet, Toggle } from '../components/ui';
import { exploreTokens, type ExploreSort, type ExploreStatus } from '../lib/explore';
import { cardFromView } from '../lib/tokenCards';
import { useLaunchpadList } from '../lib/useLaunchpadList';
import styles from './Explore.module.css';

/** TON raised thresholds for the Liquidity filter, in whole TON. The curve's reserve is the token's only liquidity. */
const RAISED_CHOICES = [0, 10, 100, 500] as const;
type RaisedChoice = (typeof RAISED_CHOICES)[number];

type Feed = { status: ExploreStatus; minRaised: RaisedChoice; sort: ExploreSort };
const DEFAULT_FEED: Feed = { status: 'all', minRaised: 0, sort: 'newest' };

const SORT_LABEL: Record<ExploreSort, string> = {
  newest: 'Newest',
  progress: 'Closest to graduation',
  raised: 'Most TON raised',
  trades: 'Most trades',
};

/** Explore TON: search, filter and sort every token launched on this launchpad. */
export function Explore() {
  const list = useLaunchpadList();
  const [text, setText] = useState('');
  const [feed, setFeed] = useState<Feed>(DEFAULT_FEED);
  const [draft, setDraft] = useState<Feed>(DEFAULT_FEED);
  const [sheetOpen, setSheetOpen] = useState(false);

  const results = useMemo(
    () =>
      exploreTokens(list.tokens, {
        text,
        status: feed.status,
        sort: feed.sort,
        minRaised: BigInt(feed.minRaised) * 1_000_000_000n,
      }).map(cardFromView),
    [list.tokens, text, feed],
  );

  const openSheet = () => {
    setDraft(feed);
    setSheetOpen(true);
  };
  const customised = feed.minRaised !== 0 || feed.sort !== 'newest';

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene="compass" title="EXPLORE" accent="TON" back="/" />

      <SearchField value={text} onChange={setText} label="Search tokens" placeholder="Name, ticker or address" />

      <Segmented<ExploreStatus>
        label="Lifecycle"
        value={feed.status}
        onChange={(status) => setFeed((f) => ({ ...f, status }))}
        options={[
          { value: 'all', label: 'All' },
          { value: 'curve', label: 'On curve' },
          { value: 'graduated', label: 'Graduated' },
        ]}
      />

      <div className={styles.toolbar}>
        <p className={styles.count} aria-live="polite">
          {list.state === 'loading' || list.state === 'error'
            ? ' '
            : `${results.length} of ${list.tokens.length} token${list.tokens.length === 1 ? '' : 's'} · ${SORT_LABEL[feed.sort]}`}
        </p>
        <button type="button" className={`btn-ghost ${customised ? styles.feedOn : ''}`} onClick={openSheet} aria-haspopup="dialog">
          <IconGear size={18} />
          Build your feed
        </button>
      </div>

      <section className={styles.list} aria-label="Tokens" aria-busy={list.state === 'loading'}>
        {(list.state === 'error' || list.state === 'partial') && <ListProblem state={list.state} onRetry={list.retry} />}
        {list.state === 'loading' ? (
          <>
            <TokenCardSkeleton />
            <TokenCardSkeleton />
          </>
        ) : list.state === 'error' ? null : list.tokens.length === 0 ? (
          <p className={styles.none}>No tokens launched yet. Be the first to launch one.</p>
        ) : results.length === 0 ? (
          <p className={styles.none}>No tokens match this feed.</p>
        ) : (
          results.map((c) => <TokenCard key={c.id} token={c} />)
        )}
      </section>

      <Sheet scene="mixer" open={sheetOpen} title="Build your feed" onClose={() => setSheetOpen(false)}>
        <div className={styles.rows}>
          <label className={styles.row}>
            <span className="caps-label">Lifecycle</span>
            <select className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as ExploreStatus })}>
              <option value="all">All</option>
              <option value="curve">On curve</option>
              <option value="graduated">Graduated</option>
            </select>
          </label>
          <label className={styles.row}>
            <span className="caps-label">
              Age
              <span className={styles.rowSub}>Needs indexed data</span>
            </span>
            <select className="input" value="any" disabled>
              <option value="any">Any</option>
            </select>
          </label>
          <label className={styles.row}>
            <span className="caps-label">
              Liquidity
              <span className={styles.rowSub}>TON raised on the curve</span>
            </span>
            <select
              className="input"
              value={draft.minRaised}
              onChange={(e) => setDraft({ ...draft, minRaised: Number(e.target.value) as RaisedChoice })}
            >
              {RAISED_CHOICES.map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? 'Any' : `${n}+ TON`}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.row}>
            <span className="caps-label">
              Creator activity
              <span className={styles.rowSub}>Needs indexed data</span>
            </span>
            <Toggle checked={false} onChange={() => undefined} label="Show tokens from active creators" disabled />
          </div>
          <label className={styles.row}>
            <span className="caps-label">Sort</span>
            <select className="input" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value as ExploreSort })}>
              {(Object.keys(SORT_LABEL) as ExploreSort[]).map((s) => (
                <option key={s} value={s}>
                  {SORT_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setFeed(draft);
            setSheetOpen(false);
          }}
        >
          Apply filters
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setDraft(DEFAULT_FEED);
            setFeed(DEFAULT_FEED);
          }}
        >
          Reset
        </button>
      </Sheet>
    </div>
  );
}
