import { Address } from '@ton/core';

/**
 * Referral attribution (ADR-008): a buy that names a referrer pays them 20% of the fee. The referrer arrives in the
 * Telegram start parameter (`r_<address>`, from https://t.me/<bot>?startapp=r_<address>) or in `?ref=<address>` on the
 * web. The first referrer seen is kept for REF_TTL_MS; a wallet is never its own referrer (the contract refuses that
 * too). Storage may be unavailable: nothing here throws into the UI.
 */

export const REF_KEY = 'lp_referrer_v1';
export const REF_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const START_PREFIX = 'r_';

type Stored = { address: string; at: number };

/** The referrer address in a start parameter or ref value, as a url-safe friendly string, or null. */
export function parseReferral(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.startsWith(START_PREFIX) ? raw.slice(START_PREFIX.length) : raw;
  try {
    return Address.parse(value).toString({ urlSafe: true, bounceable: false });
  } catch {
    return null;
  }
}

function readStored(now: number): Stored | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Stored>;
    if (typeof v.address !== 'string' || typeof v.at !== 'number' || now - v.at >= REF_TTL_MS) return null;
    return parseReferral(v.address) ? { address: v.address, at: v.at } : null;
  } catch {
    return null;
  }
}

/** Keeps the first referrer seen. `startParam` is Telegram's start_param, `search` the page's query string. */
export function captureReferral(startParam: string | null | undefined, search: string, now = Date.now()): void {
  const params = new URLSearchParams(search);
  const address = parseReferral(startParam) ?? parseReferral(params.get('tgWebAppStartParam')) ?? parseReferral(params.get('ref'));
  if (!address || readStored(now)) return;
  try {
    localStorage.setItem(REF_KEY, JSON.stringify({ address, at: now } satisfies Stored));
  } catch {
    // Storage unavailable: this visit simply has no referrer.
  }
}

/** The referrer to name on a buy by `self`, or null. Never `self`. */
export function getReferrer(self: string | null, now = Date.now()): Address | null {
  const stored = readStored(now);
  if (!stored) return null;
  const referrer = Address.parse(stored.address);
  if (self) {
    try {
      if (referrer.equals(Address.parse(self))) return null;
    } catch {
      return null;
    }
  }
  return referrer;
}

/**
 * A link that opens the mini app with `address` as referrer. `appLink` is VITE_TWA_RETURN_URL
 * (https://t.me/<bot>?startapp or https://t.me/<bot>/<app>); without one the web app gets ?ref=.
 */
export function inviteLink(address: string, appLink: string, origin: string): string {
  const ref = parseReferral(address);
  if (!ref) return '';
  if (appLink) {
    try {
      const url = new URL(appLink);
      url.searchParams.set('startapp', `${START_PREFIX}${ref}`);
      return url.toString();
    } catch {
      // A malformed VITE_TWA_RETURN_URL falls back to the web form below.
    }
  }
  const url = new URL('/', origin);
  url.searchParams.set('ref', ref);
  return url.toString();
}
