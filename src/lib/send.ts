import { Address, toNano } from '@ton/core';
import { parseAmount } from './contracts';

/** Kept back from a plain TON transfer for the wallet's own network fee. */
export const SEND_FEE_RESERVE = toNano('0.01');

export type SendCheck = { ok: true; to: string; amount: bigint } | { ok: false; error: string };

/**
 * Checks a plain TON transfer before the wallet is asked to sign it. The recipient must be a real address on this
 * network, the amount above zero, and the amount plus the fee reserve must fit the balance. An unknown balance (null)
 * blocks the send: it is never treated as enough.
 */
export function checkSend(p: {
  to: string;
  amount: string;
  balance: bigint | null;
  self: string | null;
  testnet: boolean;
}): SendCheck {
  const text = p.to.trim();
  if (!text) return { ok: false, error: 'Enter a recipient address.' };
  let parsed: Address;
  let testOnly = false;
  let bounceable = false;
  try {
    if (Address.isFriendly(text)) {
      const f = Address.parseFriendly(text);
      parsed = f.address;
      testOnly = f.isTestOnly;
      bounceable = f.isBounceable;
    } else {
      parsed = Address.parse(text);
    }
  } catch {
    return { ok: false, error: 'That is not a TON address.' };
  }
  if (testOnly && !p.testnet) return { ok: false, error: 'That is a testnet address. This app runs on TON mainnet.' };
  if (p.self) {
    try {
      if (Address.parse(p.self).equals(parsed)) return { ok: false, error: 'That is your own wallet.' };
    } catch {
      // A self address that does not parse cannot match.
    }
  }
  const amount = parseAmount(p.amount.trim(), 9);
  if (amount === null || amount <= 0n) return { ok: false, error: 'Enter an amount above 0 TON.' };
  if (p.balance === null) return { ok: false, error: 'Your balance could not be read. Refresh and try again.' };
  if (amount + SEND_FEE_RESERVE > p.balance) return { ok: false, error: 'Not enough TON for that amount plus the network fee.' };
  // Keep the address in the form the user gave (bounceable or not) so the wallet applies the matching bounce rule.
  const to = parsed.toString({ bounceable, urlSafe: true, testOnly: p.testnet });
  return { ok: true, to, amount };
}
