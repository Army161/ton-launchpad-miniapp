import { Address, toNano } from '@ton/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { avatarInitials } from '../src/lib/avatarInitials';
import { BUY_GAS, MIN_TRADE, SELL_VALUE } from '../src/lib/contracts';
import type { TokenView } from '../src/lib/launchpadApi';
import { imageProblem, validateIdentity } from '../src/lib/metadata';
import { buildHoldings, formatTonValue, launchedNotHeld, portfolioTotal } from '../src/lib/portfolio';
import { checkSend, SEND_FEE_RESERVE } from '../src/lib/send';
import { fetchWalletTonBalance } from '../src/lib/tonapi';
import { findStonAsset, stonPriceUsd, type StonAsset } from '../src/lib/stonAssets';
import { cardFromView, tokenStatusLine } from '../src/lib/tokenCards';
import {
  buyAmountForPercent,
  buyFits,
  nanoToInput,
  priceImpactPercent,
  sellAmountForPercent,
  spendableTon,
} from '../src/lib/tradeMath';
import {
  AUTO_RESERVE,
  clampSlippage,
  DEFAULT_TRADE_SETTINGS,
  displayPrefs,
  formatSlippage,
  parseTradeSettings,
  reserveNano,
  resetTradeSettings,
  saveTradeSettings,
  tonText,
  tradeSettings,
  TRADE_SETTINGS_KEY,
} from '../src/lib/tradeSettings';
import {
  addWatchedWallet,
  isWatched,
  parseWallet,
  removeWatchedWallet,
  toggleWatch,
  watchToast,
  WATCH_LIMIT,
  WATCH_TOKENS_KEY,
  watchedTokens,
  watchedWallets,
} from '../src/lib/watchlist';

// The suite runs in node: a Map-backed localStorage stands in for the browser's.
const store = new Map<string, string>();
const stub = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

beforeEach(() => {
  store.clear();
  (globalThis as Record<string, unknown>).localStorage = stub;
});
afterEach(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
});

const addr = (fill: number) => new Address(0, Buffer.alloc(32, fill));
const friendly = (fill: number, opts: { bounceable?: boolean; testOnly?: boolean } = {}) =>
  addr(fill).toString({ bounceable: opts.bounceable ?? false, urlSafe: true, testOnly: opts.testOnly ?? false });

describe('watchlist', () => {
  const token = { id: 'EQtoken1', name: 'Test One', ticker: 'TEST1' };

  it('saves a token, then removes it on the second toggle', () => {
    expect(isWatched('EQtoken1')).toBe(false);
    expect(toggleWatch(token, 1000)).toBe(true);
    expect(watchedTokens.read()).toEqual([{ ...token, addedAt: 1000 }]);
    expect(isWatched('EQtoken1')).toBe(true);
    expect(toggleWatch(token, 2000)).toBe(false);
    expect(watchedTokens.read()).toEqual([]);
  });

  it('keeps the newest token first and stores an image only when given', () => {
    toggleWatch(token, 1);
    toggleWatch({ id: 'EQtoken2', name: 'Two', ticker: 'TWO', imageUrl: 'https://x.test/a.png' }, 2);
    const [first, second] = watchedTokens.read();
    expect(first.id).toBe('EQtoken2');
    expect(first.imageUrl).toBe('https://x.test/a.png');
    expect('imageUrl' in second).toBe(false);
  });

  it('refuses a new token at the limit and says the list is full', () => {
    const full = Array.from({ length: WATCH_LIMIT }, (_, i) => ({ id: `EQ${i}`, name: 'n', ticker: 't', addedAt: i }));
    store.set(WATCH_TOKENS_KEY, JSON.stringify(full));
    expect(toggleWatch(token)).toBe('full');
    expect(watchToast('full', '$TKN')).toMatch(/full.*Remove one/);
    expect(watchToast(null, '$TKN')).toBe('This device would not save your watchlist.');
    expect(watchedTokens.read()).toHaveLength(WATCH_LIMIT);
  });

  it('reports null when storage is unavailable', () => {
    delete (globalThis as Record<string, unknown>).localStorage;
    expect(toggleWatch(token)).toBeNull();
  });

  it('drops malformed stored entries instead of failing', () => {
    store.set(WATCH_TOKENS_KEY, JSON.stringify([{ id: 'ok', name: 'a', ticker: 'b', addedAt: 1 }, { id: 5 }, 'junk', null]));
    expect(watchedTokens.read().map((t) => t.id)).toEqual(['ok']);
    store.set(WATCH_TOKENS_KEY, '{not json');
    expect(watchedTokens.read()).toEqual([]);
  });

  it('parses an address in any form and rejects text that is not one', () => {
    const expected = friendly(7);
    expect(parseWallet(addr(7).toRawString())).toBe(expected);
    expect(parseWallet(`  ${friendly(7, { bounceable: true })}  `)).toBe(expected);
    expect(parseWallet('not an address')).toBeNull();
    expect(parseWallet('')).toBeNull();
  });

  it('adds a watched wallet, trims and caps the label, and refuses duplicates', () => {
    expect(addWatchedWallet(friendly(3, { bounceable: true }), '  A very long wallet label indeed  ', 5)).toEqual({ ok: true });
    const [saved] = watchedWallets.read();
    expect(saved.address).toBe(friendly(3));
    expect(saved.label).toBe('A very long wallet label');
    expect(saved.label.length).toBe(24);
    expect(addWatchedWallet(addr(3).toRawString(), 'again')).toEqual({ ok: false, error: 'You already watch this wallet.' });
    expect(addWatchedWallet('nope', 'x')).toEqual({ ok: false, error: 'That is not a TON address.' });
  });

  it('removes a watched wallet', () => {
    addWatchedWallet(friendly(4), 'four');
    addWatchedWallet(friendly(5), 'five');
    expect(removeWatchedWallet(friendly(4))).toBe(true);
    expect(watchedWallets.read().map((w) => w.label)).toEqual(['five']);
  });
});

describe('trade settings', () => {
  it('accepts plain TON amounts at or above the minimum', () => {
    expect(tonText('0.5')).toBe('0.5');
    expect(tonText(' 2 ')).toBe('2');
    expect(tonText('0.001')).toBeNull();
    expect(tonText('0', 0n)).toBe('0');
    expect(tonText('-1')).toBeNull();
    expect(tonText('1e3')).toBeNull();
    expect(tonText('1.1234567891')).toBeNull();
    expect(tonText(3)).toBeNull();
  });

  it('clamps slippage to 0.1%–50% and rejects non-integers', () => {
    expect(clampSlippage(1)).toBe(10);
    expect(clampSlippage(100)).toBe(100);
    expect(clampSlippage(9999)).toBe(5000);
    expect(clampSlippage(1.5)).toBeNull();
    expect(clampSlippage('100')).toBeNull();
  });

  it('falls back to the default field by field', () => {
    expect(parseTradeSettings(null)).toEqual(DEFAULT_TRADE_SETTINGS);
    const parsed = parseTradeSettings({
      buyPresets: ['1', 'x', '0.001', '3', '4', '5', '6'],
      sellPercents: [50, 50, 0, 101, 25, 1.5],
      buySlippageBps: 300,
      sellSlippageBps: 'high',
      gasReserve: '0.2',
      quickReview: false,
      confirmLarge: 'yes',
      largeTradeTon: 'lots',
    });
    expect(parsed.buyPresets).toEqual(['1', '3', '4', '5']);
    expect(parsed.sellPercents).toEqual([25, 50]);
    expect(parsed.buySlippageBps).toBe(300);
    expect(parsed.sellSlippageBps).toBe(DEFAULT_TRADE_SETTINGS.sellSlippageBps);
    expect(parsed.gasReserve).toBe('0.2');
    expect(parsed.quickReview).toBe(false);
    expect(parsed.confirmLarge).toBe(true);
    expect(parsed.largeTradeTon).toBe('50');
  });

  it('saves through the parser and resets to the defaults', () => {
    expect(saveTradeSettings({ ...DEFAULT_TRADE_SETTINGS, buySlippageBps: 99999, buyPresets: ['7'] })).toBe(true);
    expect(tradeSettings.read().buySlippageBps).toBe(5000);
    expect(tradeSettings.read().buyPresets).toEqual(['7']);
    expect(JSON.parse(store.get(TRADE_SETTINGS_KEY) ?? '{}').buySlippageBps).toBe(5000);
    expect(resetTradeSettings()).toBe(true);
    expect(tradeSettings.read()).toEqual(DEFAULT_TRADE_SETTINGS);
  });

  it('keeps back one sell worth of TON on Automatic, or the fixed amount', () => {
    expect(AUTO_RESERVE).toBe(SELL_VALUE);
    expect(reserveNano({ gasReserve: 'auto' })).toBe(SELL_VALUE);
    expect(reserveNano({ gasReserve: '0.25' })).toBe(toNano('0.25'));
  });

  it('formats slippage as a percent', () => {
    expect(formatSlippage(100)).toBe('1%');
    expect(formatSlippage(50)).toBe('0.5%');
    expect(formatSlippage(25)).toBe('0.25%');
    expect(formatSlippage(125)).toBe('1.25%');
    expect(formatSlippage(10)).toBe('0.1%');
  });

  it('reads reduce-motion only when it is exactly true', () => {
    expect(displayPrefs.read()).toEqual({ reduceMotion: false });
    store.set('lp_display_prefs_v1', JSON.stringify({ reduceMotion: 'yes' }));
    expect(displayPrefs.read()).toEqual({ reduceMotion: false });
    expect(displayPrefs.write({ reduceMotion: true })).toBe(true);
    expect(displayPrefs.read()).toEqual({ reduceMotion: true });
  });
});

describe('trade math', () => {
  const reserve = SELL_VALUE;

  it('returns null, never zero, when the balance is unknown', () => {
    expect(spendableTon(null, reserve)).toBeNull();
    expect(buyAmountForPercent(null, reserve, 50)).toBeNull();
    expect(buyFits(null, reserve, MIN_TRADE)).toBeNull();
    expect(sellAmountForPercent(null, 50)).toBeNull();
  });

  it('subtracts the buy gas and the reserve, flooring at zero', () => {
    expect(spendableTon(toNano('10'), reserve)).toBe(toNano('10') - BUY_GAS - reserve);
    expect(spendableTon(toNano('0.1'), reserve)).toBe(0n);
  });

  it('takes a percent of what is spendable', () => {
    const spendable = toNano('10') - BUY_GAS - reserve;
    expect(buyAmountForPercent(toNano('10'), reserve, 100)).toBe(spendable);
    expect(buyAmountForPercent(toNano('10'), reserve, 25)).toBe(spendable / 4n);
  });

  it('checks a buy fits the balance and the minimum trade', () => {
    expect(buyFits(toNano('1'), reserve, toNano('0.8'))).toBe(true);
    expect(buyFits(toNano('1'), reserve, toNano('0.81'))).toBe(false);
    expect(buyFits(toNano('1'), reserve, MIN_TRADE - 1n)).toBe(false);
  });

  it('sells the exact balance at 100% so no dust is left', () => {
    expect(sellAmountForPercent(1001n, 100)).toBe(1001n);
    expect(sellAmountForPercent(1001n, 50)).toBe(500n);
  });

  it('formats nano amounts for an input field', () => {
    expect(nanoToInput(toNano('1.5'))).toBe('1.5');
    expect(nanoToInput(toNano('2'))).toBe('2');
    expect(nanoToInput(toNano('0.123456'))).toBe('0.1234');
  });

  it('measures price impact against the spot price', () => {
    expect(priceImpactPercent(1, 1.05)).toBeCloseTo(5);
    expect(priceImpactPercent(1, 0.9)).toBeCloseTo(10);
    expect(priceImpactPercent(0, 1)).toBeNull();
    expect(priceImpactPercent(1, Number.NaN)).toBeNull();
  });
});

describe('checkSend', () => {
  const base = { to: friendly(9), amount: '1', balance: toNano('5'), self: friendly(1), testnet: false };

  it('accepts a valid transfer and keeps the address form the user gave', () => {
    expect(checkSend(base)).toEqual({ ok: true, to: friendly(9), amount: toNano('1') });
    const bounceable = friendly(9, { bounceable: true });
    expect(checkSend({ ...base, to: bounceable })).toEqual({ ok: true, to: bounceable, amount: toNano('1') });
  });

  it('names each problem', () => {
    expect(checkSend({ ...base, to: '  ' })).toEqual({ ok: false, error: 'Enter a recipient address.' });
    expect(checkSend({ ...base, to: 'hello' })).toEqual({ ok: false, error: 'That is not a TON address.' });
    expect(checkSend({ ...base, to: friendly(9, { testOnly: true }) })).toEqual({
      ok: false,
      error: 'That is a testnet address. This app runs on TON mainnet.',
    });
    expect(checkSend({ ...base, to: addr(1).toRawString() })).toEqual({ ok: false, error: 'That is your own wallet.' });
    expect(checkSend({ ...base, amount: '0' })).toEqual({ ok: false, error: 'Enter an amount above 0 TON.' });
    expect(checkSend({ ...base, amount: 'abc' })).toEqual({ ok: false, error: 'Enter an amount above 0 TON.' });
    expect(checkSend({ ...base, balance: null })).toEqual({ ok: false, error: 'Your balance could not be read. Refresh and try again.' });
    expect(checkSend({ ...base, amount: '5' })).toEqual({ ok: false, error: 'Not enough TON for that amount plus the network fee.' });
  });

  it('keeps the network fee reserve back from the balance', () => {
    const balance = toNano('1') + SEND_FEE_RESERVE;
    expect(checkSend({ ...base, balance }).ok).toBe(true);
    expect(checkSend({ ...base, balance: balance - 1n }).ok).toBe(false);
  });

  it('allows a testnet address on testnet', () => {
    const r = checkSend({ ...base, to: friendly(9, { testOnly: true }), testnet: true });
    expect(r.ok).toBe(true);
  });
});

const view = (over: Partial<TokenView> = {}): TokenView => ({
  address: friendly(20, { bounceable: true }),
  creator: friendly(1),
  name: 'Test One',
  symbol: 'TEST1',
  description: '',
  image: 'https://x.test/t.png',
  telegram: '',
  website: '',
  twitter: '',
  virtualTon: toNano('30').toString(),
  virtualTokens: (10n ** 18n).toString(),
  realTonRaised: toNano('300').toString(),
  totalSupply: '0',
  graduationTarget: toNano('1500').toString(),
  progressBps: 2000,
  graduated: false,
  migrated: false,
  tradeCount: 3,
  dexRouter: friendly(30),
  ...over,
});

describe('portfolio', () => {
  const jetton = (fill: number, balance: string) => ({ address: addr(fill).toRawString(), symbol: 'J', name: 'Jetton', balance, decimals: 9 });

  it('joins launchpad tokens, prices curve tokens and drops zero balances', () => {
    const holdings = buildHoldings([jetton(20, (10n ** 15n).toString()), jetton(21, '0'), jetton(22, '5000000000')], [view()], friendly(1));
    expect(holdings).toHaveLength(2);
    const [ours, other] = holdings;
    expect(ours.id).toBe(view().address);
    expect(ours.name).toBe('Test One');
    expect(ours.createdByYou).toBe(true);
    // 1,000,000 whole tokens at 30 TON / 1e9 tokens.
    expect(ours.valueTon).toBeCloseTo(0.03, 10);
    expect(other.launchpad).toBeNull();
    expect(other.valueTon).toBeNull();
    expect(other.amount).toBe('5');
  });

  it('leaves a graduated token unpriced and a stranger’s token not created by you', () => {
    const [h] = buildHoldings([jetton(20, '1000')], [view({ graduated: true })], friendly(2));
    expect(h.valueTon).toBeNull();
    expect(h.createdByYou).toBe(false);
  });

  it('totals only when both the TON balance and the holdings are known', () => {
    expect(portfolioTotal(null, [])).toBeNull();
    expect(portfolioTotal(toNano('1'), null)).toBeNull();
    const holdings = buildHoldings([jetton(20, (10n ** 15n).toString()), jetton(22, '1')], [view()], null);
    const total = portfolioTotal(toNano('2'), holdings);
    // One holding has no price, so there is no total: only the priced part, kept apart.
    expect(total?.valueTon).toBeNull();
    expect(total?.knownTon).toBeCloseTo(2.03, 10);
    expect(total?.unpriced).toBe(1);
    const priced = portfolioTotal(toNano('2'), holdings.filter((h) => h.valueTon !== null));
    expect(priced?.valueTon).toBeCloseTo(2.03, 10);
  });

  it('lists launches the creator no longer holds, and only theirs', () => {
    const held = view();
    const soldOut = view({ address: friendly(23, { bounceable: true }), name: 'Sold Out' });
    const stranger = view({ address: friendly(24, { bounceable: true }), creator: friendly(2) });
    const holdings = buildHoldings([jetton(20, '1000')], [held, soldOut, stranger], friendly(1));
    expect(launchedNotHeld([held, soldOut, stranger], holdings, friendly(1)).map((t) => t.name)).toEqual(['Sold Out']);
    expect(launchedNotHeld([held, soldOut], [], friendly(1))).toHaveLength(2);
    expect(launchedNotHeld([held], [], null)).toEqual([]);
  });

  it('formats TON values', () => {
    expect(formatTonValue(1234.5678)).toBe('1,234.57');
    expect(formatTonValue(0.0312345)).toBe('0.0312');
  });
});

describe('token cards', () => {
  it('describes curve and graduated states', () => {
    expect(tokenStatusLine({ graduated: false, migrated: false, tradeCount: 1 })).toBe('On curve · 1 trade');
    expect(tokenStatusLine({ graduated: false, migrated: false, tradeCount: 3 })).toBe('On curve · 3 trades');
    expect(tokenStatusLine({ graduated: true, migrated: false, tradeCount: 9 })).toBe('Graduated · pool pending');
    expect(tokenStatusLine({ graduated: true, migrated: true, tradeCount: 9 })).toBe('Graduated · pool creation sent');
  });

  it('shows real progress on the curve', () => {
    const card = cardFromView(view());
    expect(card.raised).toBe(toNano('300'));
    expect(card.target).toBe(toNano('1500'));
    expect(card.progress).toBe(20);
  });

  it('shows a graduated token at its target and 100%', () => {
    const card = cardFromView(view({ graduated: true, migrated: true, realTonRaised: '0', progressBps: 0 }));
    expect(card.raised).toBe(toNano('1500'));
    expect(card.progress).toBe(100);
    expect(card.raisedAtLeast).toBe(true);
  });

  it('marks the raised amount exact when the real amount is known', () => {
    expect(cardFromView(view()).raisedAtLeast).toBe(false);
    expect(cardFromView(view({ graduated: true, realTonRaised: toNano('1500').toString() })).raisedAtLeast).toBe(false);
  });

  it('names an unnamed token', () => {
    expect(cardFromView(view({ name: '', image: '' })).name).toBe('Unnamed');
    expect(cardFromView(view({ image: '' })).imageUrl).toBeUndefined();
  });
});

describe('avatar initials', () => {
  it('builds two characters from a name or ticker', () => {
    expect(avatarInitials('test1')).toBe('T1');
    expect(avatarInitials('Dog Coin')).toBe('DC');
    expect(avatarInitials('QRECON')).toBe('QR');
    expect(avatarInitials('$qrecon')).toBe('QR');
    expect(avatarInitials('')).toBe('?');
    expect(avatarInitials(undefined)).toBe('?');
    // Emoji stay whole (no lone UTF-16 surrogate halves).
    expect(avatarInitials('🚀 Coin')).toBe('🚀C');
    expect(avatarInitials('🚀1')).toBe('🚀1');
    expect(avatarInitials('A🚀')).toBe('A🚀');
  });
});

describe('creator studio validation', () => {
  const identity = { name: 'Test One', symbol: 'TEST1', description: '' };

  it('passes a valid identity', () => {
    expect(validateIdentity(identity)).toEqual([]);
    expect(validateIdentity({ ...identity, website: 'https://example.com', twitter: 'https://x.com/a', telegram: 'https://t.me/a' })).toEqual([]);
  });

  it('names each identity problem', () => {
    expect(validateIdentity({ ...identity, name: ' ' })).toContain('Name is required');
    expect(validateIdentity({ ...identity, name: 'x'.repeat(33) })).toContain('Name must be at most 32 characters');
    expect(validateIdentity({ ...identity, symbol: 'test' })).toContain('Ticker must be 2–10 letters or digits');
    expect(validateIdentity({ ...identity, description: 'x'.repeat(201) })).toContain('Description must be at most 200 characters');
    expect(validateIdentity({ ...identity, twitter: 'https://facebook.com/a' })).toContain('X link must start with https://x.com/');
    expect(validateIdentity({ ...identity, website: 'http://example.com' })).toContain('Website must be an https link');
  });

  it('checks the artwork URL', () => {
    expect(imageProblem('')).toBe('An image is required');
    expect(imageProblem('http://x.test/a.png')).toBe('Image must be an https URL');
    expect(imageProblem('https://x.test/a.png')).toBeNull();
  });
});

describe('STON.fi asset lookup', () => {
  const ston = 'EQA2kCVNwVsil2EM2mB0SkXytxCqQjS4mttjDpnXmwG9T6bO';
  const list: StonAsset[] = [
    { contract_address: 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs', symbol: 'USDT', dex_usd_price: '1' },
    { contract_address: ston, symbol: 'STON', display_name: 'STON', dex_usd_price: '0.5' },
  ];

  it('finds a listed asset by any form of its address', () => {
    expect(findStonAsset(list, ston)?.symbol).toBe('STON');
    expect(findStonAsset(list, 'UQA2kCVNwVsil2EM2mB0SkXytxCqQjS4mttjDpnXmwG9T_sL')?.symbol).toBe('STON');
    expect(findStonAsset(list, Address.parse(ston).toRawString())?.symbol).toBe('STON');
  });

  it('finds nothing for an unlisted address or text that is not an address', () => {
    expect(findStonAsset(list, 'EQBJLEGjCAaZ7hLmW1LoJNa59nU6h4F56vhlk4s-4GKh9-55')).toBeUndefined();
    expect(findStonAsset(list, 'not-an-address')).toBeUndefined();
  });

  it('reads a price only when STON.fi gives a positive one', () => {
    expect(stonPriceUsd({ contract_address: ston, dex_usd_price: '0.5' })).toBe(0.5);
    expect(stonPriceUsd({ contract_address: ston, third_party_usd_price: '2' })).toBe(2);
    expect(stonPriceUsd({ contract_address: ston, dex_usd_price: 'abc' })).toBe(0);
    expect(stonPriceUsd({ contract_address: ston })).toBe(0);
  });
});

describe('wallet TON balance read', () => {
  it('gives up after the timeout when the body never arrives', async () => {
    const stalled = (() =>
      Promise.resolve({ ok: true, json: () => new Promise(() => {}) } as unknown as Response)) as typeof fetch;
    await expect(fetchWalletTonBalance('EQ-any', stalled, 20)).resolves.toBeNull();
  });

  it('gives up after the timeout when the request never answers', async () => {
    const hung = ((_url: string, init?: RequestInit) =>
      new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))) as typeof fetch;
    await expect(fetchWalletTonBalance('EQ-any', hung, 20)).resolves.toBeNull();
  });

  it('reads a balance that answers in time', async () => {
    const ok = (() => Promise.resolve({ ok: true, json: () => Promise.resolve({ balance: '2500000000' }) } as unknown as Response)) as typeof fetch;
    await expect(fetchWalletTonBalance('EQ-any', ok, 1000)).resolves.toBe(2500000000n);
  });
});

describe('review amount', () => {
  it('shows every nano of the amount being sent', () => {
    expect(nanoToInput(1234567891n, 9, 9)).toBe('1.234567891');
    expect(nanoToInput(1000000000n, 9, 9)).toBe('1');
  });
});
