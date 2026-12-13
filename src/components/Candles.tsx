import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  type UTCTimestamp,
} from 'lightweight-charts';
import { barsFor, indicators, studies, type Study } from '../lib/candles';
import type { Metric, Range, TradeHistory } from '../lib/tradeHistory';

const colors = { MA: '#ffbb45', EMA: '#45caff', VWAP: '#d398ff', RSI: '#71edba' };
type Point = { time: UTCTimestamp; value: number };
function makeChart(el: HTMLDivElement, metric: Metric, onPoint: (p: Point) => void) {
  const chart = createChart(el, {
    autoSize: true,
    layout: { background: { type: ColorType.Solid, color: '#06101f' }, textColor: '#b5c9e1' },
    grid: { vertLines: { color: '#172639' }, horzLines: { color: '#172639' } },
    timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 3 },
    handleScroll: { vertTouchDrag: false },
  });
  const priceFormat = {
    type: 'price' as const,
    precision: metric === 'price' ? 11 : 3,
    minMove: metric === 'price' ? 1e-11 : 0.001,
  };
  const candles = chart.addSeries(CandlestickSeries, { priceFormat });
  candles.priceScale().applyOptions({ scaleMargins: { top: 0.09, bottom: 0.27 } });
  const volume = chart.addSeries(HistogramSeries, {
    priceScaleId: 'volume',
    priceFormat: { type: 'volume' },
    priceLineVisible: false,
    lastValueVisible: false,
  });
  volume.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
  function line(color: string, pane = 0) {
    return chart.addSeries(
      LineSeries,
      {
        color,
        priceFormat: pane ? { type: 'price', precision: 2, minMove: 0.01 } : priceFormat,
        lineWidth: 2,
        lastValueVisible: false,
        priceLineVisible: false,
      },
      pane,
    );
  }
  const lines = { MA: line(colors.MA), EMA: line(colors.EMA), VWAP: line(colors.VWAP) };
  const trend = line('#fff');
  let rsi: ReturnType<typeof line> | undefined;
  let first = true;
  chart.subscribeClick(({ point, time, paneIndex }) => {
    if (!point || typeof time !== 'number' || paneIndex !== 0) return;
    const value = candles.coordinateToPrice(point.y);
    if (value != null) onPoint({ time, value });
  });
  return {
    remove: () => chart.remove(),
    draw: (points: Point[]) => trend.setData(points),
    update(bars: ReturnType<typeof barsFor>, active: Study[]) {
      const data = indicators(bars);
      candles.setData(bars.map((b) => ({ ...b, time: b.time as UTCTimestamp })));
      volume.setData(
        bars.map((b) => ({
          time: b.time as UTCTimestamp,
          value: b.volume,
          color: b.close >= b.open ? '#168b88' : '#b24661',
        })),
      );
      for (const name of ['MA', 'EMA', 'VWAP'] as const) {
        lines[name].setData(active.includes(name) ? (data[name] as Point[]) : []);
      }
      if (active.includes('RSI') && data.RSI.length) {
        if (!rsi) {
          rsi = line(colors.RSI, 1);
          chart.panes()[1].setHeight(85);
        }
        rsi.setData(data.RSI as Point[]);
      } else if (rsi) {
        chart.removeSeries(rsi);
        rsi = undefined;
      }
      if (first && bars.length) {
        chart.timeScale().setVisibleLogicalRange({ from: bars.length - 52, to: bars.length + 3 });
        first = false;
      }
    },
  };
}

export default function Candles({ history, range, metric }: { history: TradeHistory; range: Range; metric: Metric }) {
  const ref = useRef<HTMLDivElement>(null);
  const graph = useRef<ReturnType<typeof makeChart> | null>(null);
  const [active, setActive] = useState<Study[]>([]);
  const [points, setPoints] = useState<Point[] | null>(null);
  const bars = useMemo(() => barsFor(history.trades, range, metric), [history, range, metric]);
  const ready = bars.length > 0;
  useEffect(() => {
    if (!ref.current || !ready) return;
    const view = makeChart(ref.current, metric, (p) =>
      setPoints((prev) => {
        if (!prev || prev.length === 2) return prev;
        if (prev[0]?.time === p.time) return [p];
        return [...prev, p].sort((a, b) => a.time - b.time);
      }),
    );
    graph.current = view;
    return () => {
      view.remove();
      graph.current = null;
    };
  }, [metric, ready]);
  useEffect(() => graph.current?.update(bars, active), [bars, active]);
  useEffect(() => graph.current?.draw(points ?? []), [points, ready]);
  if (!ready) return <p>No indexed candles available.</p>;
  const missing = active.filter((s) => s !== 'VWAP' && bars.length < (s === 'RSI' ? 15 : 20));
  return (
    <>
      <div className="chips">
        {studies.map((s) => (
          <button
            type="button"
            key={s}
            className="chip"
            aria-pressed={active.includes(s)}
            onClick={() => setActive((a) => (a.includes(s) ? a.filter((x) => x !== s) : [...a, s]))}
          >
            {s}
            {s === 'VWAP' ? '' : s === 'RSI' ? ' 14' : ' 20'}
          </button>
        ))}
      </div>
      <div ref={ref} style={{ height: active.includes('RSI') ? 355 : 270, minWidth: 0 }} />
      <div className="chips">
        <button
          type="button"
          className="chip"
          disabled={bars.length < 2}
          onClick={() => setPoints(points ? null : [])}
        >
          {!points ? 'Draw trend' : points.length === 2 ? 'Clear trend' : 'Cancel drawing'}
        </button>
        {points && points.length < 2 && (
          <span role="status">Tap {points.length ? 'another' : 'a'} candle to anchor</span>
        )}
      </div>
      {missing.length > 0 && <small>More candles needed for {missing.join(', ')}.</small>}
      <small>Curve spot after trades · TON volume · UTC · Empty intervals omitted. VWAP resets daily.</small>
      <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">
        <small>TradingView Lightweight Charts™ © 2026 TradingView, Inc.</small>
      </a>
    </>
  );
}
