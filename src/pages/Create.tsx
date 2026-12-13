import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Address } from '@ton/core';
import { IconImage, IconLink, IconPlus, IconSparkle, IconTelegram, IconWarning } from '../components/Icons';
import { AppHeader, Stepper, SummaryRow, type StepState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import {
  buildCreateTokenBody,
  computeJettonAddress,
  CREATE_GAS,
  formatTokens,
  formatTon,
  getFactoryAddress,
  LAUNCH_FEE,
  MAX_INITIAL_BUY,
  MIN_TRADE,
  parseAmount,
  quoteBuy,
  randomSalt,
} from '../lib/contracts';
import { CONFIG, friendlyAddress, isConfigured } from '../lib/config';
import { fetchImageGenInfo, generateTokenImage, type ImageGenInfo } from '../lib/imageApi';
import { waitForToken } from '../lib/launchpadApi';
import {
  buildOnchainContent,
  imageProblem,
  LINK_KEYS,
  LINK_LABELS,
  METADATA_LIMITS,
  validateIdentity,
  validateMetadata,
  type LinkKey,
} from '../lib/metadata';
import styles from './Create.module.css';

type Phase = 'idle' | 'signing' | 'confirming';
type Step = 1 | 2 | 3;

const STEP_NAMES = ['Identity', 'Artwork', 'Review'] as const;
const HEADINGS: Record<Step, [string, string]> = {
  1: ['Create your', 'token'],
  2: ['Give it an', 'identity'],
  3: ['Ready for', 'launch?'],
};

function IconX({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.2-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z" />
    </svg>
  );
}

const LINK_ROWS: Record<LinkKey, { label: string; icon: ReactNode }> = {
  website: { label: 'Website', icon: <IconLink size={19} /> },
  twitter: { label: 'X', icon: <IconX /> },
  telegram: { label: 'Telegram', icon: <IconTelegram size={19} /> },
};

export function Create() {
  const { showToast } = useToast();
  const { connected, connect, sendTransaction, address } = useWallet();
  const { token: authToken } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState('');
  const [ticker, setTicker] = useState('');
  const [description, setDescription] = useState('');
  const [links, setLinks] = useState<Record<LinkKey, string>>(
    () => Object.fromEntries(LINK_KEYS.map((k) => [k, ''])) as Record<LinkKey, string>,
  );
  const [initialBuy, setInitialBuy] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadAvailable, setUploadAvailable] = useState(false);
  const [imageGen, setImageGen] = useState<ImageGenInfo | null>(null);
  const [genPrompt, setGenPrompt] = useState('');
  const [genModel, setGenModel] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genLeft, setGenLeft] = useState<number | null>(null);
  // The image URL whose preview did not load; another URL gets a fresh chance.
  const [failedPreview, setFailedPreview] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');

  // Only offer file upload and the AI generator when the server has them configured.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((h: { imageUploadConfigured?: boolean } | null) => {
        if (!cancelled) setUploadAvailable(Boolean(h?.imageUploadConfigured));
      })
      .catch(() => {});
    void fetchImageGenInfo().then((info) => {
      if (cancelled || !info) return;
      setImageGen(info);
      setGenModel(info.models[0].id);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // A new step starts at the top, as a new screen would.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const identity = {
    name,
    symbol: ticker,
    description,
    ...Object.fromEntries(LINK_KEYS.map((k) => [k, links[k].trim() || undefined])),
  };
  const image = imageUri.trim();
  const showPreview = image.startsWith('https://') && image !== failedPreview;

  const initialBuyTon = parseAmount(initialBuy || '0');
  const initialBuyError =
    initialBuyTon === null
      ? 'Enter a number like 1.5'
      : initialBuyTon > MAX_INITIAL_BUY
        ? `Your first buy is capped at ${formatTon(MAX_INITIAL_BUY)} TON`
        : initialBuyTon > 0n && initialBuyTon < MIN_TRADE
          ? `Minimum buy is ${formatTon(MIN_TRADE)} TON`
          : null;
  const initialQuote = initialBuyTon && !initialBuyError ? quoteBuy(initialBuyTon) : null;

  function goToArtwork(e: FormEvent) {
    e.preventDefault();
    const problems = validateIdentity(identity);
    if (problems.length > 0) {
      showToast(problems[0]);
      return;
    }
    setStep(2);
  }

  function goToReview(e: FormEvent) {
    e.preventDefault();
    const problem = imageProblem(image);
    if (problem) {
      showToast(problem === 'An image is required' ? 'Add token artwork first' : problem);
      return;
    }
    if (initialBuyError) {
      showToast(initialBuyError);
      return;
    }
    setReviewed(false);
    setStep(3);
  }

  async function handleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!authToken) {
      showToast('Open the app in Telegram to upload, or paste an image URL');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Image max 2MB');
      return;
    }
    setUploading(true);
    try {
      const res = await fetch('/api/metadata/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': file.type },
        body: file,
      });
      if (res.ok) {
        const { uri } = (await res.json()) as { uri: string };
        setImageUri(uri);
      } else if (res.status === 429) {
        showToast('Upload limit for today reached, paste an image URL instead');
      } else if (res.status === 415) {
        showToast('Use a PNG, JPEG, WebP or GIF image');
      } else {
        showToast(res.status === 503 ? 'Upload unavailable, paste an image URL instead' : 'Image upload failed');
      }
    } catch {
      showToast('Image upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleGenerate() {
    // Enter in the prompt field comes here too, so the button's own guard is repeated.
    if (generating || uploading) return;
    if (!authToken) {
      showToast('Open the app in Telegram to generate an image');
      return;
    }
    const prompt = genPrompt.trim();
    if (prompt.length < 3) {
      showToast('Describe the image first, e.g. "a golden rocket dog"');
      return;
    }
    setGenerating(true);
    const result = await generateTokenImage(authToken, prompt, genModel || undefined);
    setGenerating(false);
    if (result.status === 'ok') {
      setImageUri(result.uri);
      setGenLeft(result.remaining);
    } else {
      showToast(result.message);
    }
  }

  async function launch(e: FormEvent) {
    e.preventDefault();
    const meta = { ...identity, image };
    const problems = validateMetadata(meta);
    if (problems.length > 0) {
      showToast(problems[0]);
      return;
    }
    if (initialBuyError || initialBuyTon === null) {
      showToast(initialBuyError ?? 'Invalid first buy');
      return;
    }
    if (!connected || !address) {
      connect();
      return;
    }
    if (!reviewed) {
      showToast('Tick "I reviewed my token details" first');
      return;
    }
    const factory = getFactoryAddress();
    if (!factory) {
      showToast('Launches open once the factory contract is deployed');
      return;
    }

    const salt = randomSalt();
    const creator = Address.parse(address);
    const jettonAddress = await computeJettonAddress(factory, creator, salt);
    const body = buildCreateTokenBody({ salt, content: buildOnchainContent(meta), initialBuyTon });

    setPhase('signing');
    try {
      await sendTransaction({
        to: friendlyAddress(factory),
        amount: (LAUNCH_FEE + initialBuyTon + CREATE_GAS).toString(),
        payload: body.toBoc().toString('base64'),
      });
    } catch (err) {
      setPhase('idle');
      showToast(err instanceof Error && /reject|cancel/i.test(err.message) ? 'Transaction cancelled' : 'Wallet did not send the transaction');
      return;
    }

    setPhase('confirming');
    showToast('Sent. Waiting for the token to appear on-chain…');
    const id = friendlyAddress(jettonAddress);
    const confirmed = await waitForToken(id, () => true);
    setPhase('idle');
    if (confirmed) {
      showToast(`${meta.symbol} is live`);
      navigate(`/token/${id}`);
    } else {
      // The token page keeps looking for the token for a while and says the launch is not confirmed yet.
      showToast('Launch not confirmed yet. Check your wallet history before launching again.');
      navigate(`/token/${id}`, { state: { launched: true } });
    }
  }

  const busy = phase !== 'idle';
  const steps = STEP_NAMES.map((label, i) => ({
    label,
    state: (i + 1 < step ? 'done' : i + 1 === step ? 'current' : 'todo') as StepState,
  }));
  const [heading, accent] = HEADINGS[step];
  const linkCount = LINK_KEYS.filter((k) => links[k].trim()).length;
  const firstBuyText = initialBuyTon && initialBuyTon > 0n ? `${formatTon(initialBuyTon)} TON` : '0 TON';

  return (
    <div className={`page page--no-nav ${styles.page}`}>
      <AppHeader scene={step === 1 ? 'rocket' : step === 2 ? 'paint' : 'seal'}
        title={heading}
        accent={accent}
        back={step === 1 ? '/' : true}
        onBack={step > 1 ? () => !busy && setStep((s) => (s - 1) as Step) : undefined}
        compact
      />
      <Stepper steps={steps} label="Launch steps" />

      {step === 1 && (
        <form onSubmit={goToArtwork} className={styles.form} noValidate>
          <label className={styles.field}>
            <span className="caps-label">Token name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name your token" maxLength={METADATA_LIMITS.name} />
          </label>
          <label className={styles.field}>
            <span className="caps-label">Ticker</span>
            <input
              className="input"
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="TOKEN"
              maxLength={METADATA_LIMITS.symbol}
              autoCapitalize="characters"
            />
          </label>
          <label className={styles.field}>
            <span className="caps-label">Description</span>
            <textarea
              className={`input ${styles.textarea}`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell your community what this is about"
              maxLength={METADATA_LIMITS.description}
              rows={3}
            />
          </label>
          <fieldset className={styles.links}>
            <legend className="caps-label">Project links</legend>
            {LINK_KEYS.map((key) => (
              <label key={key} className={styles.linkRow}>
                <span className={styles.linkName}>
                  {LINK_ROWS[key].icon}
                  {LINK_ROWS[key].label}
                </span>
                <input
                  className={`input ${styles.linkInput}`}
                  type="url"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={links[key]}
                  onChange={(e) => setLinks((prev) => ({ ...prev, [key]: e.target.value }))}
                  placeholder="https://"
                  aria-label={`${LINK_LABELS[key].label} link`}
                  maxLength={METADATA_LIMITS.url}
                />
              </label>
            ))}
            <p className={styles.note}>Links are public and become part of your token metadata.</p>
          </fieldset>
          <button type="submit" className="btn-primary">Continue to artwork</button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={goToReview} className={styles.form} noValidate>
          {uploadAvailable ? (
            <label className={`${styles.drop}${uploading || generating ? ` ${styles.dropBusy}` : ''}`}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImage}
                disabled={uploading || generating}
                className="sr-only"
              />
              <IconImage size={40} />
              <strong className={styles.dropTitle}>{uploading ? 'Uploading…' : 'Upload token artwork'}</strong>
              <span className={styles.dropSub}>PNG / JPG / WEBP · max 2 MB</span>
              <ArtPreview show={showPreview} src={image} onError={() => setFailedPreview(image)} />
            </label>
          ) : (
            <div className={styles.drop}>
              <IconImage size={40} />
              <strong className={styles.dropTitle}>Token artwork</strong>
              <span className={styles.dropSub}>Paste an https image link below</span>
              <ArtPreview show={showPreview} src={image} onError={() => setFailedPreview(image)} />
            </div>
          )}
          <label className={styles.field}>
            <span className="field-label">{uploadAvailable ? '…or paste an image link' : 'Image link (https)'}</span>
            <input
              className="input"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={imageUri}
              onChange={(e) => setImageUri(e.target.value)}
              placeholder="https://…/logo.png"
              maxLength={METADATA_LIMITS.url}
            />
          </label>

          {imageGen && (
            <>
              <div className={styles.divider}><span>or generate with AI</span></div>
              <textarea
                className={`input ${styles.textarea}`}
                value={genPrompt}
                onChange={(e) => setGenPrompt(e.target.value)}
                placeholder="Describe your token artwork…"
                maxLength={imageGen.promptMax}
                aria-label="Describe your token artwork"
                rows={2}
                onKeyDown={(e) => {
                  // Enter here makes an image; it must not move to the next step.
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!generating) void handleGenerate();
                  }
                }}
              />
              {imageGen.models.length > 1 && (
                <select className="input" value={genModel} onChange={(e) => setGenModel(e.target.value)} aria-label="Image model" disabled={generating}>
                  {imageGen.models.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              )}
              <button type="button" className="btn-secondary" onClick={() => void handleGenerate()} disabled={generating || uploading || genLeft === 0}>
                <IconSparkle size={18} />
                {generating ? 'Generating… (up to a minute)' : 'Generate artwork'}
              </button>
              <p className={styles.note}>Free, {genLeft ?? imageGen.userDailyLimit} left today.</p>
            </>
          )}

          <label className={styles.field}>
            <span className="caps-label">Your first buy (optional)</span>
            <span className={styles.tonInput}>
              <input
                className="input"
                value={initialBuy}
                onChange={(e) => setInitialBuy(e.target.value.replace(/[^\d.]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                aria-describedby="first-buy-note"
              />
              <span className={styles.tonUnit}>TON</span>
            </span>
            <span id="first-buy-note" className={initialBuyError ? 'field-error' : styles.note}>
              {initialBuyError ??
                (initialQuote && initialQuote.tokensOut > 0n
                  ? `Shown publicly with your launch. You receive ≈ ${formatTokens(initialQuote.tokensOut)} ${ticker}.`
                  : `Shown publicly with your launch. Up to ${formatTon(MAX_INITIAL_BUY)} TON.`)}
            </span>
          </label>

          <div className="btn-row">
            <button type="button" className="btn-secondary" onClick={() => setStep(1)}>Back</button>
            <button type="submit" className="btn-primary" disabled={uploading || generating}>Review launch</button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={launch} className={styles.form} noValidate>
          <div className={`panel ${styles.previewCard}`}>
            <span className={styles.previewArt}>
              {showPreview ? (
                <img src={image} alt="" width={64} height={64} referrerPolicy="no-referrer" onError={() => setFailedPreview(image)} />
              ) : (
                <IconPlus size={30} />
              )}
            </span>
            <span className={styles.previewText}>
              <strong>{name.trim() || 'Your token name'}</strong>
              <span>${ticker || 'TOKEN'}</span>
              <small>Metadata preview</small>
            </span>
          </div>

          <div className={styles.editList}>
            <EditRow label="Name" value={name.trim()} onEdit={() => setStep(1)} />
            <EditRow label="Ticker" value={ticker ? `$${ticker}` : ''} onEdit={() => setStep(1)} />
            <EditRow label="Artwork" value={image ? (showPreview ? 'Added' : 'Link added') : ''} onEdit={() => setStep(2)} />
            <EditRow label="Project links" value={linkCount ? `${linkCount} of 3` : 'None'} onEdit={() => setStep(1)} />
          </div>

          <p className="caps-label">Launch summary</p>
          <div className={`panel ${styles.summary}`}>
            <SummaryRow label="Network" value={CONFIG.network === 'testnet' ? 'TON testnet' : 'TON'} />
            <SummaryRow label="Launch fee" value={`${CONFIG.launchFee} TON`} />
            <SummaryRow label="Optional first buy" value={firstBuyText} />
            <SummaryRow label="Network funding" value={`${formatTon(CREATE_GAS)} TON, unused part refunded`} />
            <SummaryRow label="Trading fee" value={`${CONFIG.tradeFeePercent}% (${CONFIG.creatorFeeShare}% to you)`} />
            <SummaryRow label="Graduation target" value={`${CONFIG.graduationTarget.toLocaleString('en-US')} TON → STON.fi`} />
            <SummaryRow label="You send" value={`${formatTon(LAUNCH_FEE + (initialBuyTon ?? 0n) + CREATE_GAS)} TON`} strong />
          </div>

          <div className={`notice notice--warn ${styles.permanent}`} role="note">
            <IconWarning size={20} />
            <span>Token details are permanent. Check everything before signing.</span>
          </div>

          <label className={styles.check}>
            <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
            <span>I reviewed my token details</span>
          </label>

          <button type="submit" className="btn-primary" disabled={busy || !isConfigured() || (connected && !reviewed)}>
            {phase === 'signing'
              ? 'Confirm in your wallet…'
              : phase === 'confirming'
                ? 'Waiting for confirmation…'
                : connected
                  ? 'Launch token'
                  : 'Connect wallet to launch'}
          </button>
          <p className={styles.note}>
            {isConfigured()
              ? 'Wallet approval is required. Launch status appears after submission.'
              : 'Launches open once the factory contract is deployed.'}
          </p>
        </form>
      )}
    </div>
  );
}

function ArtPreview({ show, src, onError }: { show: boolean; src: string; onError: () => void }) {
  if (!show) return null;
  return <img src={src} alt="Token artwork preview" width={96} height={96} className={styles.dropPreview} referrerPolicy="no-referrer" onError={onError} />;
}

function EditRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className={styles.editRow}>
      <span className={styles.editLabel}>{label}</span>
      <span className={styles.editValue}>{value || '—'}</span>
      <button type="button" className={styles.editBtn} onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`}>
        Edit
      </button>
    </div>
  );
}
