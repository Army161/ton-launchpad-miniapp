import { beginCell } from '@ton/core';
import type { V3Trace, V3Transaction } from '../../api/_lib/trades';

/**
 * Real mainnet data, read from toncenter v3 on 2026-12-13 for the two tokens on the first factory
 * (EQBJLEGj…-55): TEST1 (launch, a 0.1 TON buy, a 100000000-token sell for 3 nanoTON, a sell of the rest) and
 * QRECON (JettonSetup with a 2 TON creator buy). Hashes, logical times, times, trace ids, sources, opcodes and the
 * external-out bodies are copied verbatim. The traces are rebuilt in toncenter's shape around those transactions;
 * the child transaction hashes in them are placeholders.
 */

export const FACTORY_RAW = '0:492C41A3080699EE12E65B52E824D6B9F6753A878179EAF865938B3EE062A1F7';
export const TEST1 = 'EQCeZtdMKQQ11QO15H6P9bSPzcbk0ZJFBguzpI-pxXHt04sY';
export const TEST1_RAW = '0:9E66D74C290435D503B5E47E8FF5B48FCDC6E4D19245060BB3A48FA9C571EDD3';
export const QRECON = 'EQBdOcKxeJVYV_WBnsMysIs-Vbq7mjXHfc7bxtNUEyTTvExn';
export const QRECON_RAW = '0:5D39C2B178955857F5819EC332B08B3E55BABB9A35C77DCEDBC6D3541324D3BC';
/** Creator and only trader of both tokens (Wallet-W5). */
export const TRADER = 'EQAilXDBqbF_t4Bd1qRJEqgLoJVXom6-LOIDkVYZt8lRkk1C';
export const TRADER_RAW = '0:229570C1A9B17FB7805DD6A44912A80BA09557A26EBE2CE203915619B7C95192';
/** The trader's TEST1 jetton wallet. */
export const TEST1_WALLET_RAW = '0:F1DFAD56D51DB60507E3608DA48316602712AE245D367D17655069F8E608C763';
export const TREASURY_RAW = '0:4DC07EBB8BBA76DE7D8B620109B44116A7DA78E0796AA03CD91C15E6DA67142B';

type Compact = { hash: string; lt: string; now: number; trace: string; op: string; src: string; ext: string[] };

const ok = { aborted: false, compute_ph: { success: true }, action: { success: true } };

export function minterTx(account: string, c: Compact): V3Transaction {
  return {
    account,
    hash: c.hash,
    lt: c.lt,
    now: c.now,
    trace_id: c.trace,
    description: ok,
    in_msg: { source: c.src, destination: account, opcode: c.op },
    out_msgs: c.ext.map((body) => ({ source: account, destination: null, message_content: { body } })),
  };
}

export const TEST1_TXS: V3Transaction[] = [
  {
    hash: 'Y4/nwns5arjNv3/SIcxJbzxKSRDkwHbWzZ23KMWPuqk=',
    lt: '117780106000005',
    now: 1795126821,
    trace: 'ylDqxq6+3dYZhyk1DcieFAntSrJv+r7E5R9D8vbRaj0=',
    op: '0x4c500002',
    src: FACTORY_RAW,
    ext: ['te6cckEBAQEAOAAAa0xQAQEAAAAAAAAAAIAEUq4YNTYv9vALutSJIlUBdBKq9E3XxZxAcirDNvkqMl1ZVIOQnhdQIZd/Rh4='],
  },
  {
    hash: 'bRfR8jsk/WvYeI3gku4yXTia3N40tZWwWyCQ4w8e7xw=',
    lt: '117780507000007',
    now: 1795126982,
    trace: 'E+s0Xf4bnRVOG26NQRvuCgZbjHtqBm7GC3CLitsnlVs=',
    op: '0x4c500003',
    src: TRADER_RAW,
    ext: ['te6cckEBAQEARwAAikxQAQIAAAAAAAAAAIAEUq4YNTYv9vALutSJIlUBdBKq9E3XxZxAcirDNvkqMlQF9eEAcLkVeheFJmMST4Aww1AEBddcgFMUuw0='],
  },
  {
    hash: 'DLHxC0YKtHtmqJ6p248sLMyH/rW9vuYj5uaBp8x9oHA=',
    lt: '117780657000012',
    now: 1795127042,
    trace: '8wFM8G+YXxUAlBjcKuJmZ344wC8SNccfebcbuiqKqo0=',
    op: '0x7bdd97de',
    src: TEST1_WALLET_RAW,
    ext: ['te6cckEBAQEAPAAAdExQAQIAAAAAAAAAAIAEUq4YNTYv9vALutSJIlUBdBKq9E3XxZxAcirDNvkqMkEDQF9eEAAQFAXXXH0aWMhc'],
  },
  {
    hash: 'wYa2bazsA8ttA7KGILjWbZQ9jjjCWczax3IpyvIqWYU=',
    lt: '117782727000027',
    now: 1795127869,
    trace: 'uo3NfYlUl4KrdPZ+svuSoBG562MR3f8PsBSLHQxtSgM=',
    op: '0x7bdd97de',
    src: TEST1_WALLET_RAW,
    ext: ['te6cckEBAQEARAAAhExQAQIAAAAAAAAAAIAEUq4YNTYv9vALutSJIlUBdBKq9E3XxZxAcirDNvkqMkQF11x8cLkVebgnFmMR8cAwv2gBATlAORA='],
  },
].map((c) => minterTx(TEST1_RAW, c));

export const QRECON_TXS: V3Transaction[] = [
  minterTx(QRECON_RAW, {
    hash: '5vCqw6Zvy5pcS8aTsanUG97ymc3uBLqqrU0YGawj1L8=',
    lt: '122888866000020',
    now: 1797168241,
    trace: 'BOsWf180Pvj5dyKCbZK6LnEpw8+6Kb+pPFuIUYb+lgo=',
    op: '0x4c500002',
    src: FACTORY_RAW,
    ext: [
      'te6cckEBAQEAPAAAc0xQAQEAAAAAAAAAAIAEUq4YNTYv9vALutSJIlUBdBKq9E3XxZxAcirDNvkqMkPZ8OtnHBKuiO5rKAGvKbnq',
      'te6cckEBAQEASAAAjExQAQIAAAAAAAAAAIAEUq4YNTYv9vALutSJIlUBdBKq9E3XxZxAcirDNvkqMlR3NZQAfZ4EVUmTJNQBbjYAP0JABHTTOgDufaOx',
    ],
  }),
];

/** A text-comment message body (op 0 + UTF-8) as toncenter sends it: a base64 BoC. */
export function commentBody(text: string): string {
  return beginCell().storeUint(0, 32).storeStringTail(text).endCell().toBoc().toString('base64');
}

/** A child transaction in a trace: `account` received a message from `source`, with text `comment` if given. */
export function child(
  hash: string,
  account: string,
  source: string,
  opcode: string | null,
  success = true,
  comment?: string,
): V3Transaction {
  return {
    account,
    hash,
    lt: '1',
    now: 1,
    description: success ? ok : { aborted: true, compute_ph: { success: false }, action: null },
    in_msg: { source, destination: account, opcode, ...(comment ? { message_content: { body: commentBody(comment) } } : {}) },
  };
}

/** A trace whose root is the trader's wallet transaction, then the minter transaction `minter`, then `children`. */
export function traceAround(minter: V3Transaction, children: V3Transaction[], finished = true): V3Trace {
  const root = child('ROOT=', TRADER_RAW, '', null);
  const txs: Record<string, V3Transaction> = { [root.hash]: root, [minter.hash]: minter };
  for (const c of children) txs[c.hash] = c;
  return {
    trace_id: minter.trace_id ?? '',
    is_incomplete: !finished,
    trace_info: { trace_state: finished ? 'complete' : 'pending' },
    trace: {
      tx_hash: root.hash,
      children: [{ tx_hash: minter.hash, children: children.map((c) => ({ tx_hash: c.hash, children: [] })) }],
    },
    transactions: txs,
  };
}

/** The finished traces of the three TEST1 trades, in the shapes read on 2026-12-13. */
export function test1Traces(): V3Trace[] {
  const [, buy, smallSell, sell] = TEST1_TXS;
  return [
    traceAround(buy, [
      child('MINT=', TEST1_WALLET_RAW, TEST1_RAW, '0x178d4519'),
      child('BFEE-C=', TRADER_RAW, TEST1_RAW, '0x00000000', true, 'Creator fee'),
      child('BFEE-P=', TREASURY_RAW, TEST1_RAW, '0x00000000', true, 'Platform fee'),
    ]),
    // The 3-nanoTON sell: the 1-nanoTON platform fee aborted at the uninitialised treasury; the payout landed.
    traceAround(smallSell, [
      child('SPAY1=', TRADER_RAW, TEST1_RAW, '0x00000000', true, 'Sell proceeds'),
      child('SFEE1=', TREASURY_RAW, TEST1_RAW, '0x00000000', false, 'Platform fee'),
    ]),
    // The trader is also TEST1's creator, so the creator fee lands on the same wallet as the payout.
    traceAround(sell, [
      child('SPAY2=', TRADER_RAW, TEST1_RAW, '0x00000000', true, 'Sell proceeds'),
      child('SFEE2-C=', TRADER_RAW, TEST1_RAW, '0x00000000', true, 'Creator fee'),
      child('SFEE2-P=', TREASURY_RAW, TEST1_RAW, '0x00000000', true, 'Platform fee'),
    ]),
  ];
}
