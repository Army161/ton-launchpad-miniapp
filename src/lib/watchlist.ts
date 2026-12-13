import { Address } from '@ton/core';
import { localStore } from './localStore';

/**
 * The Watchlist (Bandana Edition "Watch & Track"): tokens and watch-only wallets saved on this device. Nothing here
 * leaves the device, and a saved wallet is only ever read, never signed for.
 */

export type WatchedToken = { id: string; name: string; ticker: string; imageUrl?: string; addedAt: number };
export type WatchedWallet = { address: string; label: string; addedAt: number };

export const WATCH_TOKENS_KEY = 'lp_watch_tokens_v1';
export const WATCH_WALLETS_KEY = 'lp_watch_wallets_v1';
export const WATCH_LIMIT = 100;
export const WALLET_LABEL_MAX = 24;

const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isToken(v: unknown): v is WatchedToken {
  if (typeof v !== 'object' || v === null) return false;
  const t = v as Record<string, unknown>;
  return str(t.id) && typeof t.name === 'string' && typeof t.ticker === 'string' && time(t.addedAt) && (t.imageUrl === undefined || typeof t.imageUrl === 'string');
}

function isWallet(v: unknown): v is WatchedWallet {
  if (typeof v !== 'object' || v === null) return false;
  const w = v as Record<string, unknown>;
  return str(w.address) && typeof w.label === 'string' && w.label.length <= WALLET_LABEL_MAX && time(w.addedAt) && parseWallet(w.address) !== null;
}

const list = <T>(guard: (v: unknown) => v is T) => (raw: unknown): T[] => (Array.isArray(raw) ? raw.filter(guard).slice(0, WATCH_LIMIT) : []);

export const watchedTokens = localStore<WatchedToken[]>(WATCH_TOKENS_KEY, [], list(isToken));
export const watchedWallets = localStore<WatchedWallet[]>(WATCH_WALLETS_KEY, [], list(isWallet));

export function isWatched(id: string, tokens: readonly WatchedToken[] = watchedTokens.read()): boolean {
  return tokens.some((t) => t.id === id);
}

/**
 * Saves the token, or removes it when it is already saved. Returns whether it is saved now, 'full' when the list is
 * at WATCH_LIMIT (remove one first), or null if storage refused.
 */
export function toggleWatch(token: Omit<WatchedToken, 'addedAt'>, now = Date.now()): boolean | 'full' | null {
  const tokens = watchedTokens.read();
  if (isWatched(token.id, tokens)) return watchedTokens.write(tokens.filter((t) => t.id !== token.id)) ? false : null;
  if (tokens.length >= WATCH_LIMIT) return 'full';
  const saved: WatchedToken = { id: token.id, name: token.name, ticker: token.ticker, addedAt: now };
  if (token.imageUrl) saved.imageUrl = token.imageUrl;
  return watchedTokens.write([saved, ...tokens]) ? true : null;
}

/** A TON address in any form, as a user-friendly bounceable=false string, or null when it is not an address. */
/** The toast for a toggleWatch result. */
export function watchToast(result: boolean | 'full' | null, label: string): string {
  if (result === 'full') return `Your watchlist is full (${WATCH_LIMIT} tokens). Remove one to add ${label}.`;
  if (result === null) return 'This device would not save your watchlist.';
  return result ? `${label} added to your watchlist` : `${label} removed from your watchlist`;
}

export function parseWallet(text: string): string | null {
  try {
    return Address.parse(text.trim()).toString({ bounceable: false, urlSafe: true });
  } catch {
    return null;
  }
}

export type AddWalletResult = { ok: true } | { ok: false; error: string };

export function addWatchedWallet(address: string, label: string, now = Date.now()): AddWalletResult {
  const parsed = parseWallet(address);
  if (!parsed) return { ok: false, error: 'That is not a TON address.' };
  const name = label.trim().slice(0, WALLET_LABEL_MAX);
  const wallets = watchedWallets.read();
  if (wallets.some((w) => w.address === parsed)) return { ok: false, error: 'You already watch this wallet.' };
  if (wallets.length >= WATCH_LIMIT) return { ok: false, error: `You can watch up to ${WATCH_LIMIT} wallets.` };
  return watchedWallets.write([{ address: parsed, label: name, addedAt: now }, ...wallets])
    ? { ok: true }
    : { ok: false, error: 'This device would not save it. Check that site storage is allowed.' };
}

export function removeWatchedWallet(address: string): boolean {
  return watchedWallets.write(watchedWallets.read().filter((w) => w.address !== address));
}
