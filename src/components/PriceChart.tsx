import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  chartPoints,
  formatAxisValue,
  niceTicks,
  RANGE_SECONDS,
  tickLabels,
  type ChartPoint,
  type Metric,
  type Range,
  type TradeHistory,
} from '../lib/tradeHistory';
import styles from './PriceChart.module.css';

const PAD = { top: 12, right: 12, bottom: 24, left: 56 };

/**
 * The curve's price (or market cap) over time as a step line: each bucket's close holds until the next bucket ends,
 * so a price never shows before the trade that set it. One series, so no legend; a crosshair snaps to the nearest
 * point on hover, touch and the arrow keys, and the same readout is announced for screen readers.
 */
export function PriceChart({ history, metric, range, now }: { history: TradeHistory; metric: Metric; range: Range; now: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const points = useMemo(() => chartPoints(history, range, metric, now), [history, range, metric, now]);
  // A point picked for another range or metric may no longer exist.
  const index = active != null && active < points.length ? active : null;

  const { w, h } = size;
  const innerW = Math.max(0, w - PAD.left - PAD.right);
  const innerH = Math.max(0, h - PAD.top - PAD.bottom);
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), innerH < 140 ? 3 : 4);
  const labels = tickLabels(ticks);
  const yMin = ticks[0] ?? 0;
  const yMax = ticks[ticks.length - 1] ?? 1;
  const t0 = points[0]?.t ?? now;
  const t1 = Math.max(points[points.length - 1]?.t ?? now, t0 + 1);
  const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0)) * innerW;
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin || 1)) * innerH;

  let line = '';
  points.forEach((p, i) => {
    line += i === 0 ? `M${x(p.t)},${y(p.value)}` : `H${x(p.t)}V${y(p.value)}`;
  });
  const area = points.length ? `${line}V${PAD.top + innerH}H${x(t0)}Z` : '';
  const xTicks = timeTicks(t0, t1, innerW < 320 ? 3 : 5);
  const unit = 'TON';

  function pick(clientX: number) {
    const el = wrap.current;
    if (!el || points.length === 0) return;
    const px = clientX - el.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(points[i].t) - px) < Math.abs(x(points[best].t) - px)) best = i;
    setActive(best);
  }

  function onKey(e: KeyboardEvent) {
    if (points.length === 0) return;
    const last = points.length - 1;
    const cur = index ?? last;
    const next = e.key === 'ArrowLeft' ? cur - 1 : e.key === 'ArrowRight' ? cur + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (next == null) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(last, next)));
  }

  const shown = index != null ? points[index] : null;
  const first = points[0];
  const lastPoint = points[points.length - 1];
  const totalTrades = points.reduce((n, p) => n + p.trades, 0);
  const name = metric === 'price' ? 'Price' : 'Market cap';
  const summary = first && lastPoint
    ? `${name} went from ${formatAxisValue(first.value, 4)} to ${formatAxisValue(lastPoint.value, 4)} ${unit} over this window, with ${totalTrades} ${totalTrades === 1 ? 'trade' : 'trades'}.`
    : '';

  return (
    <div className={styles.chart}>
      <div
        ref={wrap}
        className={styles.plot}
        tabIndex={0}
        role="img"
        aria-label={`${name} chart, ${range} steps. ${summary} Use the arrow keys to read each step.`}
        onPointerMove={(e: PointerEvent) => pick(e.clientX)}
        onPointerDown={(e: PointerEvent) => pick(e.clientX)}
        onPointerLeave={(e: PointerEvent) => { if (e.pointerType === 'mouse') setActive(null); }}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        {w > 0 && h > 0 && (
          <svg width={w} height={h} aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id="price-wash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--highlight)" stopOpacity="0.16" />
                <stop offset="1" stopColor="var(--highlight)" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {ticks.map((v, i) => (
              <g key={v}>
                <line className={styles.grid} x1={PAD.left} x2={PAD.left + innerW} y1={y(v)} y2={y(v)} />
                <text className={styles.axis} x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end">{labels[i]}</text>
              </g>
            ))}
            {xTicks.map((t) => (
              <text key={t} className={styles.axis} x={x(t)} y={h - 6} textAnchor="middle">{timeLabel(t, t1 - t0)}</text>
            ))}
            <path d={area} fill="url(#price-wash)" />
            <path d={line} className={styles.line} />
            {shown && (
              <g>
                <line className={styles.cross} x1={x(shown.t)} x2={x(shown.t)} y1={PAD.top} y2={PAD.top + innerH} />
                <circle className={styles.dot} cx={x(shown.t)} cy={y(shown.value)} r={4.5} />
              </g>
            )}
          </svg>
        )}
        {shown && w > 0 && (
          <div
            className={styles.tip}
            style={{ left: Math.min(Math.max(x(shown.t), PAD.left + 70), w - 70), top: PAD.top }}
          >
            <strong className="num">{formatAxisValue(shown.value, 4)} {unit}</strong>
            <span>{pointLabel(shown, history.launchedAt, range)}</span>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {shown ? `${formatAxisValue(shown.value, 4)} ${unit}, ${pointLabel(shown, history.launchedAt, range)}` : ''}
      </p>
    </div>
  );
}

/** What a readout says about the moment it shows. */
function pointLabel(p: ChartPoint, launchedAt: number | null, range: Range): string {
  if (!p.bucket) return launchedAt != null && p.t <= launchedAt + RANGE_SECONDS[range] ? 'At launch' : 'Start of window';
  const span = `${clock(p.bucket.from)}–${clock(p.bucket.to)}`;
  return `${span} · ${p.trades === 0 ? 'no trades' : p.trades === 1 ? '1 trade' : `${p.trades} trades`}`;
}

function clock(t: number): string {
  return new Date(t * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function timeLabel(t: number, span: number): string {
  const d = new Date(t * 1000);
  if (span > 2 * 86400) return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return clock(t);
}

/** Evenly spaced times across [t0, t1], rounded to whole minutes. */
function timeTicks(t0: number, t1: number, count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = t0 + ((t1 - t0) * (i + 0.5)) / count;
    out.push(Math.round(t / 60) * 60);
  }
  return out;
}
