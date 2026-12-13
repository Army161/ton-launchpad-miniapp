import { describe, expect, it } from 'vitest';
import { Address } from '@ton/core';
import { exploreTokens, matchesSearch } from '../src/lib/explore';
import type { TokenView } from '../src/lib/launchpadApi';

const ADDR_A = 'EQCeZtdMKQQ11QO15H6P9bSPzcbk0ZJFBguzpI-pxXHt04sY';

function token(over: Partial<TokenView>): TokenView {
  return {
    address: ADDR_A,
    creator: ADDR_A,
    name: 'Token',
    symbol: 'TKN',
    description: '',
    image: '',
    telegram: '',
    website: '',
    twitter: '',
    virtualTon: '30000000000',
    virtualTokens: '1000000000000000000',
    realTonRaised: '0',
    totalSupply: '0',
    graduationTarget: '1500000000000',
    progressBps: 0,
    graduated: false,
    migrated: false,
    tradeCount: 0,
    dexRouter: ADDR_A,
    ...over,
  };
}

// Two more valid, distinct addresses for the other tokens.
const addrB = new Address(0, Buffer.alloc(32, 1)).toString();
const addrC = new Address(0, Buffer.alloc(32, 2)).toString();

const doge = token({ address: ADDR_A, name: 'Super Doge', symbol: 'SDOGE', progressBps: 1200, tradeCount: 3, realTonRaised: '5000000000' });
const cat = token({ address: addrB, name: 'Space Cat', symbol: 'SCAT', progressBps: 9000, tradeCount: 1, realTonRaised: '900000000000' });
const grad = token({ address: addrC, name: 'Moon Frog', symbol: 'FROG', progressBps: 10000, graduated: true, tradeCount: 40, realTonRaised: '1500000000000' });
const list = [doge, cat, grad]; // API order: newest first

describe('explore search', () => {
  it('matches part of the name or ticker, ignoring case and a leading $', () => {
    expect(matchesSearch(doge, 'doge')).toBe(true);
    expect(matchesSearch(doge, '$sdo')).toBe(true);
    expect(matchesSearch(doge, '  SUPER ')).toBe(true);
    expect(matchesSearch(doge, 'cat')).toBe(false);
  });

  it('matches an address in any of its forms, and only that token', () => {
    const raw = Address.parse(ADDR_A).toRawString();
    const nonBounceable = Address.parse(ADDR_A).toString({ bounceable: false });
    expect(matchesSearch(doge, raw)).toBe(true);
    expect(matchesSearch(doge, nonBounceable)).toBe(true);
    expect(matchesSearch(cat, ADDR_A)).toBe(false);
  });

  it('treats an empty search or a lone $ as matching everything', () => {
    expect(exploreTokens(list, { text: '', status: 'all', sort: 'newest' })).toHaveLength(3);
    expect(exploreTokens(list, { text: '$', status: 'all', sort: 'newest' })).toHaveLength(3);
  });
});

describe('explore filter and sort', () => {
  it('keeps a migrated token at the top for progress and TON raised', () => {
    // Migration clears the reserve: the API then reports 0 raised and 0 progress.
    const migrated = token({ address: addrC, name: 'Moon Frog', symbol: 'FROG', progressBps: 0, graduated: true, migrated: true, realTonRaised: '0' });
    expect(exploreTokens([doge, cat, migrated], { text: '', status: 'all', sort: 'progress' })[0]).toBe(migrated);
    expect(exploreTokens([doge, cat, migrated], { text: '', status: 'all', sort: 'raised' })[0]).toBe(migrated);
  });

  it('filters by curve or graduated', () => {
    expect(exploreTokens(list, { text: '', status: 'curve', sort: 'newest' })).toEqual([doge, cat]);
    expect(exploreTokens(list, { text: '', status: 'graduated', sort: 'newest' })).toEqual([grad]);
  });

  it('keeps the API newest-first order for "newest"', () => {
    expect(exploreTokens(list, { text: '', status: 'all', sort: 'newest' })).toEqual([doge, cat, grad]);
  });

  it('sorts by progress, TON raised and trades, highest first', () => {
    expect(exploreTokens(list, { text: '', status: 'curve', sort: 'progress' })).toEqual([cat, doge]);
    expect(exploreTokens(list, { text: '', status: 'all', sort: 'raised' })).toEqual([grad, cat, doge]);
    expect(exploreTokens(list, { text: '', status: 'all', sort: 'trades' })).toEqual([grad, doge, cat]);
  });

  it('keeps only tokens that raised at least the minimum, counting a migrated token at its target', () => {
    const migrated = token({ address: addrC, name: 'Moon Frog', symbol: 'FROG', graduated: true, migrated: true, realTonRaised: '0' });
    const ton = (n: number) => BigInt(n) * 1_000_000_000n;
    expect(exploreTokens([doge, cat, migrated], { text: '', status: 'all', sort: 'newest', minRaised: ton(10) })).toEqual([cat, migrated]);
    expect(exploreTokens([doge, cat, migrated], { text: '', status: 'all', sort: 'newest', minRaised: ton(1000) })).toEqual([migrated]);
    expect(exploreTokens([doge, cat, migrated], { text: '', status: 'all', sort: 'newest', minRaised: 0n })).toEqual([doge, cat, migrated]);
  });

  it('does not reorder the list it is given', () => {
    const input = [doge, cat, grad];
    exploreTokens(input, { text: '', status: 'all', sort: 'trades' });
    expect(input).toEqual([doge, cat, grad]);
  });
});
