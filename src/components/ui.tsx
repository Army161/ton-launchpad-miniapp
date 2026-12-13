import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { displayPrefs } from '../lib/tradeSettings';
import { useNavigate } from 'react-router-dom';
import { Cloth, Crown } from './Brand';
import { IconBack, IconChevronRight, IconClose, IconSearch } from './Icons';
import styles from './ui.module.css';

/**
 * Shared Bandana Edition parts. Decoration (cloth, crown, brush strokes) never carries data; every control here is a
 * real button with a visible state and a 44px touch target.
 */

/** The crown over "TON LAUNCHPAD": the launchpad's wordmark. */
export function Wordmark({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className={`${styles.wordmark} ${size === 'lg' ? styles.wordmarkLg : ''}`} aria-label="TON Launchpad" role="img">
      <Crown size={size === 'lg' ? 30 : 24} className={styles.wordmarkCrown} />
      <span className={styles.wordmarkTon}>TON</span>
      <span className={styles.wordmarkPad}>LAUNCHPAD</span>
    </span>
  );
}

/** A rough blue brush stroke drawn under the accent word of a page title. */
export function BrushUnderline({ className = '' }: { className?: string }) {
  return (
    <svg className={`${styles.brush} ${className}`} viewBox="0 0 220 16" preserveAspectRatio="none" aria-hidden>
      <path
        d="M3 10.5 C40 6.5 92 5 150 5.6 C178 5.9 200 6.8 217 8.4 C219 8.7 219 10.6 217 10.8 C190 12.4 150 11.6 108 12 C70 12.4 34 13.6 6 14 C1.8 14 0.8 11 3 10.5 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Top of every screen: torn bandanna cloth in the corners, the wordmark, an optional back button and action, then the
 * page title in white graffiti with the accent word in blue over a brush stroke.
 */
export function AppHeader({
  title,
  accent,
  stack = false,
  subtitle,
  back,
  onBack,
  action,
  compact = false,
}: {
  title?: string;
  accent?: string;
  /** Put the accent on its own line. */
  stack?: boolean;
  subtitle?: ReactNode;
  /** Show a back button; a string is the route to go to, `true` goes back in history. */
  back?: string | boolean;
  /** Runs instead of the route change, for a screen whose back step is internal (a form's previous step). */
  onBack?: () => void;
  action?: ReactNode;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const goBack = () => {
    if (onBack) onBack();
    else if (typeof back === 'string') navigate(back);
    else if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };
  return (
    <header className={`${styles.header} ${compact ? styles.headerCompact : ''}`}>
      <Cloth corner="left" className={styles.cloth} />
      <Cloth corner="right" className={styles.cloth} />
      {!back && action ? (
        // A tab screen with an action (Discover): wordmark on the left, the action on the right.
        <div className={`${styles.topRow} ${styles.topRowSplit}`}>
          <Wordmark />
          <div className={`${styles.topSide} ${styles.topSideRight}`}>{action}</div>
        </div>
      ) : (
        <div className={styles.topRow}>
          <div className={styles.topSide}>
            {back && (
              <button type="button" className={styles.iconBtn} onClick={goBack} aria-label="Back">
                <IconBack size={22} />
              </button>
            )}
          </div>
          <Wordmark />
          <div className={`${styles.topSide} ${styles.topSideRight}`}>{action}</div>
        </div>
      )}
      {title && (
        <h1 className={`${styles.title} ${stack ? styles.titleStack : ''}`}>
          <span className={styles.titleWhite}>{title}</span>
          {accent && (
            <>
              {stack ? null : ' '}
              <span className={styles.titleBlue}>
                {accent}
                <BrushUnderline className={styles.titleBrush} />
              </span>
            </>
          )}
        </h1>
      )}
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
    </header>
  );
}

export type SegOption<T extends string> = { value: T; label: ReactNode; disabled?: boolean };

/** A pill-shaped segmented control. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={`seg ${className}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A row of choice chips; one is on at a time. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
  even = false,
}: {
  options: SegOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
  even?: boolean;
}) {
  return (
    <div className={`chips ${even ? 'chips--even' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="chip"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** An on/off switch. */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="toggle"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}

/** A row in a settings list. With `onClick` or `to` it is a button; `trailing` replaces the chevron. */
export function MenuRow({
  icon,
  label,
  sub,
  value,
  onClick,
  to,
  trailing,
  disabled,
}: {
  icon?: ReactNode;
  label: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  onClick?: () => void;
  to?: string;
  trailing?: ReactNode;
  disabled?: boolean;
}) {
  const navigate = useNavigate();
  const action = onClick ?? (to ? () => navigate(to) : undefined);
  const body = (
    <>
      {icon && <span className={styles.rowIcon}>{icon}</span>}
      <span className="menu-row-label">
        {label}
        {sub && <span className="menu-row-sub">{sub}</span>}
      </span>
      {value !== undefined && <span className="menu-row-value">{value}</span>}
      {trailing ?? (action ? <IconChevronRight size={18} className="menu-row-chev" /> : null)}
    </>
  );
  if (action) {
    return (
      <button type="button" className="menu-row" onClick={action} disabled={disabled}>
        {body}
      </button>
    );
  }
  return <div className="menu-row">{body}</div>;
}

export type StepState = 'done' | 'current' | 'todo';

/** Numbered steps joined by a line: Identity, Artwork, Review, or Signature, Submitted, Settled. */
export function Stepper({ steps, label }: { steps: { label: string; state: StepState }[]; label: string }) {
  return (
    <ol className={styles.stepper} aria-label={label}>
      {steps.map((s, i) => (
        <li key={s.label} className={`${styles.step} ${styles[`step_${s.state}`]}`} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className={styles.stepDot}>{s.state === 'done' ? '✓' : i + 1}</span>
          <span className={styles.stepLabel}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open sheets; the app behind them stays inert until the last one closes. */
let openSheets = 0;

/**
 * A bottom sheet over a dimmed page, as a modal dialog: focus moves into it when it opens, Tab stays inside it, the
 * app behind it is inert, and focus returns to what opened it when it closes. Escape and the backdrop close it.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  const { reduceMotion } = displayPrefs.use();
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    openSheets += 1;
    if (root) root.inert = true;
    const box = dialog.current;
    const focusables = () => (box ? Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)) : []);
    (focusables()[0] ?? box)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close.current();
        return;
      }
      if (e.key !== 'Tab' || !box) return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        box.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || !box.contains(at))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (at === last || !box.contains(at))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openSheets -= 1;
      if (root && openSheets === 0) root.inert = false;
      if (opener?.isConnected) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  // Rendered outside #root, so the app behind it can be made inert without making the sheet inert too.
  return createPortal(
    <div className={`${styles.sheetLayer}${reduceMotion ? ' reduce-motion' : ''}`}>
      <button type="button" className={styles.sheetBackdrop} aria-label="Close" tabIndex={-1} onClick={onClose} />
      <section ref={dialog} className={styles.sheet} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle}>{title}</h2>
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close">
            <IconClose size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>,
    document.body,
  );
}

/** An empty state: icon, headline, one line, and an optional action. */
export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon?: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`panel ${styles.empty}`}>
      {icon && <span className={styles.emptyIcon}>{icon}</span>}
      <div className={styles.emptyBody}>
        <p className={styles.emptyTitle}>{title}</p>
        {text && <p className={styles.emptyText}>{text}</p>}
      </div>
      {children && <div className={styles.emptyAction}>{children}</div>}
    </div>
  );
}

/** A label/value line in a summary panel. Missing values show as a dash, never as zero. */
export function SummaryRow({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={styles.summaryRow}>
      <span className={styles.summaryLabel}>{label}</span>
      <span className={`${styles.summaryValue} num ${strong ? styles.summaryStrong : ''}`}>{value ?? '—'}</span>
    </div>
  );
}

/** A small section heading with an optional action on the right. */
export function SectionHead({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.sectionHead}>
      <h2 className="section-title">{title}</h2>
      {action}
    </div>
  );
}

/** A search box with the magnifier inside it. */
export function SearchField({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="search">
      <IconSearch size={20} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
      />
    </label>
  );
}

/** What a list says when it could not load or loaded only in part. Never an empty list. */
export function ListProblem({ state, onRetry }: { state: 'error' | 'partial'; onRetry: () => void }) {
  if (state === 'partial') {
    return (
      <p className="notice notice--warn" role="status">
        Some tokens could not be loaded right now.
        <button type="button" className="btn-ghost btn-sm" onClick={onRetry}>
          Try again
        </button>
      </p>
    );
  }
  return (
    <div className="notice notice--error" role="alert">
      <span style={{ flex: 1 }}>Could not load tokens. This is not an empty list; try again shortly.</span>
      <button type="button" className="btn-secondary btn-sm" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
