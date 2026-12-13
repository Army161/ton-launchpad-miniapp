import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppHeader, Chips, Segmented, Toggle } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { formatTon } from '../lib/contracts';
import {
  AUTO_RESERVE,
  clampSlippage,
  DEFAULT_TRADE_SETTINGS,
  formatSlippage,
  MAX_SLIPPAGE_BPS,
  MIN_SLIPPAGE_BPS,
  resetTradeSettings,
  saveTradeSettings,
  SLIPPAGE_CHOICES,
  tonText,
  tradeSettings,
} from '../lib/tradeSettings';
import styles from './Hub.module.css';

type Side = 'buy' | 'sell';

/** The form's own copy of the settings: every field is text until Save checks it. */
type Draft = {
  buyPresets: string[];
  sellPercents: string[];
  buySlippage: string;
  sellSlippage: string;
  reserve: 'auto' | 'custom';
  reserveTon: string;
  quickReview: boolean;
  confirmLarge: boolean;
  largeTradeTon: string;
};

function toDraft(): Draft {
  const s = tradeSettings.read();
  return {
    buyPresets: [...s.buyPresets, '', '', '', ''].slice(0, 4),
    sellPercents: [...s.sellPercents.map(String), '', '', '', '', ''].slice(0, 5),
    buySlippage: String(s.buySlippageBps / 100),
    sellSlippage: String(s.sellSlippageBps / 100),
    reserve: s.gasReserve === 'auto' ? 'auto' : 'custom',
    reserveTon: s.gasReserve === 'auto' ? '' : s.gasReserve,
    quickReview: s.quickReview,
    confirmLarge: s.confirmLarge,
    largeTradeTon: s.largeTradeTon,
  };
}

/** Percent text (e.g. "1.5") to basis points, or null when it is not a number in range. */
function slippageBps(text: string): number | null {
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(text.trim())) return null;
  const bps = Math.round(Number(text.trim()) * 100);
  if (bps < MIN_SLIPPAGE_BPS || bps > MAX_SLIPPAGE_BPS) return null;
  return clampSlippage(bps);
}

/** Trade settings: presets, slippage, the funding reserve and confirmations, saved on this device. */
export function TradeSettings() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [side, setSide] = useState<Side>('buy');
  const [draft, setDraft] = useState<Draft>(toDraft);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const slippageText = side === 'buy' ? draft.buySlippage : draft.sellSlippage;
  const slippageChoice = SLIPPAGE_CHOICES.find((c) => String(c / 100) === slippageText.trim());

  function save() {
    const presets = draft.buyPresets.map((p) => p.trim()).filter(Boolean);
    if (!presets.length) return setError('Add at least one buy preset.');
    if (presets.some((p) => tonText(p) === null)) return setError('Each buy preset must be a TON amount of at least 0.01.');
    const percents = draft.sellPercents.map((p) => p.trim()).filter(Boolean);
    if (!percents.length) return setError('Add at least one sell percentage.');
    if (percents.some((p) => !/^\d{1,3}$/.test(p) || Number(p) < 1 || Number(p) > 100)) {
      return setError('Each sell percentage must be a whole number from 1 to 100.');
    }
    const buyBps = slippageBps(draft.buySlippage);
    const sellBps = slippageBps(draft.sellSlippage);
    if (buyBps === null || sellBps === null) {
      return setError(`Slippage must be between ${formatSlippage(MIN_SLIPPAGE_BPS)} and ${formatSlippage(MAX_SLIPPAGE_BPS)}.`);
    }
    let reserve: string = 'auto';
    if (draft.reserve === 'custom') {
      const r = tonText(draft.reserveTon, 0n);
      if (r === null) return setError('Enter the TON to keep back, for example 0.2.');
      reserve = r;
    }
    const large = tonText(draft.largeTradeTon);
    if (draft.confirmLarge && large === null) return setError('Enter the large-trade limit in TON.');
    setError(null);
    const ok = saveTradeSettings({
      buyPresets: [...new Set(presets)],
      sellPercents: percents.map(Number),
      buySlippageBps: buyBps,
      sellSlippageBps: sellBps,
      gasReserve: reserve,
      quickReview: draft.quickReview,
      confirmLarge: draft.confirmLarge,
      largeTradeTon: large ?? DEFAULT_TRADE_SETTINGS.largeTradeTon,
    });
    if (!ok) return setError('Could not save. Storage is unavailable in this browser.');
    setDraft(toDraft());
    showToast('Trade settings saved');
  }

  function reset() {
    if (!resetTradeSettings()) return setError('Could not reset. Storage is unavailable in this browser.');
    setError(null);
    setDraft(toDraft());
    showToast('Defaults restored');
  }

  return (
    <div className={`page ${styles.page}`}>
      <AppHeader scene="gear" title="Trade" accent="Settings" back="/profile" subtitle="Saved on this device. Every trade is still reviewed and signed in your wallet." />

      <Segmented<Side>
        label="Settings side"
        value={side}
        onChange={setSide}
        options={[
          { value: 'buy', label: 'Buy' },
          { value: 'sell', label: 'Sell' },
        ]}
      />

      <section className="panel">
        <div className={styles.cardHead}>
          <div>
            <div className={styles.cardTitle}>{side === 'buy' ? 'Buy presets (TON)' : 'Sell presets (% of balance)'}</div>
            <div className={styles.cardSub}>{side === 'buy' ? 'Up to four amounts for Quick Buy.' : 'Up to five percentages for Quick Sell.'}</div>
          </div>
        </div>
        {side === 'buy' ? (
          <div className={styles.presetEdit}>
            {draft.buyPresets.map((p, i) => (
              <input
                key={i}
                className="input num"
                inputMode="decimal"
                aria-label={`Buy preset ${i + 1}`}
                value={p}
                placeholder="—"
                onChange={(e) => set({ buyPresets: draft.buyPresets.map((v, j) => (j === i ? e.target.value : v)) })}
              />
            ))}
          </div>
        ) : (
          <div className={styles.percentEdit}>
            {draft.sellPercents.map((p, i) => (
              <input
                key={i}
                className="input num"
                inputMode="numeric"
                aria-label={`Sell preset ${i + 1}`}
                value={p}
                placeholder="—"
                onChange={(e) => set({ sellPercents: draft.sellPercents.map((v, j) => (j === i ? e.target.value : v)) })}
              />
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className={styles.cardTitle}>Slippage tolerance</div>
        <div className={styles.cardSub} style={{ marginBottom: 10 }}>
          The {side} reverts if the price moves more than this before it lands.
        </div>
        <Chips<string>
          label="Slippage"
          even
          value={slippageChoice ? String(slippageChoice) : null}
          onChange={(v) => set(side === 'buy' ? { buySlippage: String(Number(v) / 100) } : { sellSlippage: String(Number(v) / 100) })}
          options={SLIPPAGE_CHOICES.map((c) => ({ value: String(c), label: formatSlippage(c) }))}
        />
        <label className={styles.fieldGroup} style={{ marginTop: 10 }}>
          <span className="field-label">Custom (%)</span>
          <input
            className="input num"
            inputMode="decimal"
            value={slippageText}
            onChange={(e) => set(side === 'buy' ? { buySlippage: e.target.value } : { sellSlippage: e.target.value })}
          />
        </label>
      </section>

      {side === 'buy' && (
        <section className="panel">
          <div className={styles.cardTitle}>Network funding reserve</div>
          <div className={styles.cardSub} style={{ marginBottom: 10 }}>
            TON kept back when you buy by percentage, so you can still pay to sell later.
          </div>
          <Chips<'auto' | 'custom'>
            label="Funding reserve"
            even
            value={draft.reserve}
            onChange={(v) => set({ reserve: v })}
            options={[
              { value: 'auto', label: `Automatic (${formatTon(AUTO_RESERVE)} TON)` },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          {draft.reserve === 'custom' && (
            <label className={styles.fieldGroup} style={{ marginTop: 10 }}>
              <span className="field-label">Keep back (TON)</span>
              <input className="input num" inputMode="decimal" value={draft.reserveTon} onChange={(e) => set({ reserveTon: e.target.value })} placeholder="0.2" />
            </label>
          )}
        </section>
      )}

      <section className="panel">
        <div className={styles.cardTitle}>Confirmations</div>
        <div className={styles.toggleRow}>
          <span className={styles.toggleText}>
            Quick review
            <span className={styles.toggleSub}>Show the order summary before your wallet opens.</span>
          </span>
          <Toggle checked={draft.quickReview} onChange={(v) => set({ quickReview: v })} label="Quick review" />
        </div>
        <div className={styles.toggleRow}>
          <span className={styles.toggleText}>
            Confirm large trades
            <span className={styles.toggleSub}>Always show the summary for a buy above the limit.</span>
          </span>
          <Toggle checked={draft.confirmLarge} onChange={(v) => set({ confirmLarge: v })} label="Confirm large trades" />
        </div>
        {draft.confirmLarge && (
          <label className={styles.fieldGroup}>
            <span className="field-label">Large-trade limit (TON)</span>
            <input className="input num" inputMode="decimal" value={draft.largeTradeTon} onChange={(e) => set({ largeTradeTon: e.target.value })} />
          </label>
        )}
        <div className={styles.toggleRow}>
          <span className={styles.toggleText}>
            Price-impact alert
            <span className={styles.toggleSub}>Warn when one trade moves the curve price a lot.</span>
          </span>
          <span className="planned">Planned</span>
        </div>
      </section>

      {error && <p className="notice notice--error" role="alert">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn-secondary" onClick={reset}>Reset defaults</button>
        <button type="button" className="btn-primary" onClick={save}>Save preferences</button>
      </div>
      <button type="button" className="btn-ghost" onClick={() => navigate('/profile')}>Done</button>
    </div>
  );
}
