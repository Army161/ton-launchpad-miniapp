import { Address } from '@ton/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureReferral, getReferrer, inviteLink, parseReferral, REF_KEY, REF_TTL_MS } from '../src/lib/referral';

const A = new Address(0, Buffer.alloc(32, 1));
const B = new Address(0, Buffer.alloc(32, 2));
const a = A.toString({ urlSafe: true, bounceable: false });
const b = B.toString({ urlSafe: true, bounceable: false });

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('referral', () => {
  it('parses r_<address>, a bare address and a raw address, and rejects junk', () => {
    expect(parseReferral(`r_${a}`)).toBe(a);
    expect(parseReferral(a)).toBe(a);
    expect(parseReferral(A.toRawString())).toBe(a);
    expect(parseReferral('r_nope')).toBeNull();
    expect(parseReferral('')).toBeNull();
    expect(parseReferral(undefined)).toBeNull();
  });

  it('fits Telegram start_param (64 chars, [A-Za-z0-9_-])', () => {
    const param = new URL(inviteLink(a, 'https://t.me/TONLaunchpad_Bot?startapp', 'https://x.test')).searchParams.get('startapp')!;
    expect(param.length).toBeLessThanOrEqual(64);
    expect(param).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseReferral(param)).toBe(a);
  });

  it('captures from start_param, tgWebAppStartParam or ?ref and keeps the first one', () => {
    captureReferral(`r_${a}`, '', 1000);
    captureReferral(`r_${b}`, '', 2000);
    expect(getReferrer(null, 3000)?.equals(A)).toBe(true);
    localStorage.removeItem(REF_KEY);
    captureReferral(undefined, `?tgWebAppStartParam=r_${b}`, 1000);
    expect(getReferrer(null, 1000)?.equals(B)).toBe(true);
    localStorage.removeItem(REF_KEY);
    captureReferral(undefined, `?ref=${a}`, 1000);
    expect(getReferrer(null, 1000)?.equals(A)).toBe(true);
  });

  it('never names the buyer as their own referrer', () => {
    captureReferral(`r_${a}`, '', 1000);
    expect(getReferrer(A.toString(), 1000)).toBeNull();
    expect(getReferrer(b, 1000)?.equals(A)).toBe(true);
  });

  it('expires after the TTL, and a new referrer can then be kept', () => {
    captureReferral(`r_${a}`, '', 0);
    expect(getReferrer(null, REF_TTL_MS)).toBeNull();
    captureReferral(`r_${b}`, '', REF_TTL_MS);
    expect(getReferrer(null, REF_TTL_MS + 1)?.equals(B)).toBe(true);
  });

  it('ignores a corrupt stored value', () => {
    localStorage.setItem(REF_KEY, '{"address":"junk","at":1}');
    expect(getReferrer(null, 2)).toBeNull();
    localStorage.setItem(REF_KEY, 'not json');
    expect(getReferrer(null, 2)).toBeNull();
  });

  it('builds a t.me startapp link, a short-name link and a web fallback', () => {
    expect(inviteLink(a, 'https://t.me/TONLaunchpad_Bot?startapp', 'https://x.test')).toBe(`https://t.me/TONLaunchpad_Bot?startapp=r_${a}`);
    expect(inviteLink(a, 'https://t.me/Bot/launch', 'https://x.test')).toBe(`https://t.me/Bot/launch?startapp=r_${a}`);
    expect(inviteLink(a, '', 'https://x.test')).toBe(`https://x.test/?ref=${a}`);
    expect(inviteLink('junk', '', 'https://x.test')).toBe('');
    expect(() => inviteLink(a, 'not a url', 'https://x.test')).not.toThrow();
    expect(inviteLink(a, 'not a url', 'https://x.test')).toBe(`https://x.test/?ref=${a}`);
  });
});
