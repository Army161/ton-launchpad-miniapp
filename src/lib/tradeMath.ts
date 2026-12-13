import { BUY_GAS, MIN_TRADE } from './contracts';

/**
 * Amounts for the Quick Buy and Quick Sell chips, in nano units. Every helper returns null rather than guess when the
 * balance it depends on is unknown: a missing balance is not zero.
 */

/** TON a buy may spend: the wallet balance less the gas sent with the buy and the reserve the user keeps back. */
export function spendableTon(balance: bigint | null, reserve: bigint): bigint | null {
  if (balance === null) return null;
  const left = balance - BUY_GAS - reserve;
  return left > 0n ? left : 0n;
}

/** `percent` of the spendable TON, rounded down to whole nanoTON; null when the balance is unknown. */
export function buyAmountForPercent(balance: bigint | null, reserve: bigint, percent: number): bigint | null {
  const spendable = spendableTon(balance, reserve);
  if (spendable === null) return null;
  return (spendable * BigInt(Math.round(percent * 100))) / 10_000n;
}

/** Whether a buy of `amount` fits in the wallet with the gas and reserve kept back. Unknown balance: null. */
export function buyFits(balance: bigint | null, reserve: bigint, amount: bigint): boolean | null {
  const spendable = spendableTon(balance, reserve);
  return spendable === null ? null : amount <= spendable && amount >= MIN_TRADE;
}

/** `percent` of a jetton balance; 100% is the whole balance exactly, so nothing is left as dust. */
export function sellAmountForPercent(balance: bigint | null, percent: number): bigint | null {
  if (balance === null) return null;
  if (percent >= 100) return balance;
  return (balance * BigInt(Math.round(percent * 100))) / 10_000n;
}

/** Turns nano units into the text an amount field shows: no trailing zeros, at most `fraction` decimals. */
export function nanoToInput(value: bigint, decimals = 9, fraction = 4): string {
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const rest = (value % base).toString().padStart(decimals, '0').slice(0, fraction).replace(/0+$/, '');
  return rest ? `${whole}.${rest}` : whole.toString();
}

/**
 * Price impact of a curve buy or sell, in percent: how far the average price paid moves from the spot price before
 * the trade. Both prices are TON per whole token; null if either is not a positive number.
 */
export function priceImpactPercent(spotBefore: number, averagePrice: number): number | null {
  if (!(spotBefore > 0) || !(averagePrice > 0)) return null;
  return Math.abs((averagePrice - spotBefore) / spotBefore) * 100;
}
