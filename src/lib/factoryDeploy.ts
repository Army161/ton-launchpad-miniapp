import { Address, beginCell, storeStateInit, toNano } from '@ton/core';
import { LaunchpadFactory, type FactoryInfo } from '../contracts/LaunchpadFactory';

// The mainnet factory deploy as one wallet-approved transaction (docs/EXECUTION.md, "Factory deploy from a wallet app"). It sends what
// contracts/scripts/deploy.ts sends, but the owner's wallet app signs it, so no mnemonic is ever put in a file.

/**
 * The founder's mainnet configuration. The treasury is the address he gave on 2026-11-17. The router and its pTON
 * master and wallet are the ones the mainnet checks of 2026-11-14 resolved (STON.fi API and the pTON master on-chain)
 * and the mainnet-fork graduation ran against (docs/VERIFICATION.md). The page checks them again before it sends.
 */
export const MAINNET_FACTORY = {
  treasury: 'UQBNwH67i7p23n2LYgEJtEEWp9p44HlqoDzZHBXm2mcUKyF3',
  stonRouter: 'EQDx--jUU9PUtHltPYZX7wdzIi0SPY3KZ8nvOs0iZvQJd6Ql',
  ptonMaster: 'EQBnGWMCf3-FZZq1W4IWcWiGAc3PHuZ0_H-7sad2oY00o83S',
  ptonWallet: 'EQDwOyDlewGw8MkeXgZ_oOmPTIhJIlaJwhJmf4ffIPKv-294',
} as const;

/** Same amounts as contracts/scripts/deploy.ts. */
export const DEPLOY_VALUE = toNano('0.1');
export const MIN_DEPLOYER_BALANCE = toNano('0.2');
/** How long the wallet app may take to send what the page asked for (TON Connect `validUntil`). */
export const SEND_VALID_SECONDS = 600;
/** After `validUntil` the wallet's transaction can no longer be accepted. The margin covers clocks and the last blocks. */
export const SEND_EXPIRY_MARGIN_SECONDS = 120;

export type FactoryPlan = {
  owner: Address;
  treasury: Address;
  liquidityManager: Address;
  router: Address;
  ptonWallet: Address;
  factory: Address;
  /** The one TON Connect message: 0.1 TON to the factory's address with its state init and an empty body. */
  message: { address: string; amount: string; stateInit: string };
};

/**
 * The factory a wallet deploys: it is the owner and, as the founder chose on 2026-11-18, the liquidity manager too
 * (the default of the deploy script). The address follows from these values, so another wallet gets another factory.
 */
export async function planFactoryDeploy(p: {
  owner: Address;
  treasury: Address;
  router: Address;
  ptonWallet: Address;
}): Promise<FactoryPlan> {
  const liquidityManager = p.owner;
  const factory = await LaunchpadFactory.fromInit(p.owner, p.treasury, liquidityManager, {
    $$type: 'DexConfig',
    router: p.router,
    ptonWallet: p.ptonWallet,
  });
  if (!factory.init) throw new Error('The factory has no state init.');
  return {
    owner: p.owner,
    treasury: p.treasury,
    liquidityManager,
    router: p.router,
    ptonWallet: p.ptonWallet,
    factory: factory.address,
    message: {
      // Bounceable, as the script sends it: if the deploy fails the TON comes back.
      address: factory.address.toString({ bounceable: true, testOnly: false }),
      amount: DEPLOY_VALUE.toString(),
      stateInit: beginCell().store(storeStateInit(factory.init)).endCell().toBoc().toString('base64'),
    },
  };
}

/** What is wrong with a deployed factory's own report, or null. The checks of the deploy script, and the owner. */
export function factoryInfoProblem(info: FactoryInfo, plan: FactoryPlan): string | null {
  if (!info.owner.equals(plan.owner)) return 'The factory reports another owner.';
  if (!info.treasury.equals(plan.treasury)) return 'The factory reports another treasury.';
  if (!info.liquidityManager.equals(plan.liquidityManager)) return 'The factory reports another liquidity manager.';
  if (!info.dex.router.equals(plan.router) || !info.dex.ptonWallet.equals(plan.ptonWallet)) {
    return 'The factory reports another STON.fi router or pTON wallet.';
  }
  if (info.tradeFeeBps !== 200n || info.creatorFeeBps !== 6000n) return 'The factory reports unexpected fee parameters.';
  return null;
}

type Fields = Record<string, unknown>;
const field = (o: Fields, snake: string, camel: string) => o[snake] ?? o[camel];

/**
 * Checks STON.fi's own description of the router (GET /v1/routers/{address}), as the deploy script does on mainnet:
 * a v2 constant-product router with pool creation on, whose pTON master and wallet are the expected ones.
 * Returns a short description; throws with the reason when something differs.
 */
export function checkRouterInfo(body: unknown, expected: { router: Address; ptonMaster: Address; ptonWallet: Address }): string {
  const info = (body as { router?: unknown } | null)?.router;
  if (!info || typeof info !== 'object') throw new Error('STON.fi did not describe the router.');
  const r = info as Fields;
  const address = (v: unknown, what: string) => {
    try {
      return Address.parse(String(v));
    } catch {
      throw new Error(`STON.fi gave no valid ${what}.`);
    }
  };
  if (!address(r.address, 'router address').equals(expected.router)) throw new Error('STON.fi described another router.');
  const major = field(r, 'major_version', 'majorVersion');
  const minor = field(r, 'minor_version', 'minorVersion');
  const type = String(field(r, 'router_type', 'routerType') ?? '');
  if (major !== 2) throw new Error(`Router is v${String(major)}; graduation needs a STON.fi v2 router.`);
  // The API's exact name; a looser match would also take a type such as "ConstantSum".
  if (type !== 'ConstantProduct') throw new Error(`Router type is ${type || 'unknown'}; it must be constant product.`);
  if (field(r, 'pool_creation_enabled', 'poolCreationEnabled') !== true) throw new Error('This router does not allow pool creation.');
  if (!address(field(r, 'pton_master_address', 'ptonMasterAddress'), 'pTON master').equals(expected.ptonMaster)) {
    throw new Error('STON.fi names another pTON master for this router.');
  }
  if (!address(field(r, 'pton_wallet_address', 'ptonWalletAddress'), 'pTON wallet').equals(expected.ptonWallet)) {
    throw new Error('STON.fi names another pTON wallet for this router.');
  }
  return `v${String(major)}.${String(minor ?? '?')}, ${type}`;
}

/** Where the page keeps the one send it asked a wallet for: the browser's storage, so a reload does not forget it. */
export type SendStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** One entry per factory, so a try with another wallet does not erase what was asked of the first. */
const pendingSendKey = (factory: Address) => `factory-deploy:pending-send:${factory.toRawString()}`;

/** A SendStore that can also say whether the browser's storage, not only this page view's memory, holds an entry. */
export type SafeSendStore = SendStore & { kept(key: string): boolean };

/** A store that never throws and still works for this page view when the browser's storage is closed. */
export function safeSendStore(storage: () => SendStore | undefined): SafeSendStore {
  const memory = new Map<string, string>();
  const real = <T>(read: (s: SendStore) => T): T | undefined => {
    try {
      const s = storage();
      return s ? read(s) : undefined;
    } catch {
      return undefined;
    }
  };
  return {
    getItem: (key) => real((s) => s.getItem(key)) ?? memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
      real((s) => s.setItem(key, value));
    },
    removeItem: (key) => {
      memory.delete(key);
      real((s) => s.removeItem(key));
    },
    kept: (key) => {
      const stored = real((s) => s.getItem(key));
      if (stored === undefined || stored === null) return false;
      // What this page view wrote must be what the storage holds; an entry another tab wrote is kept as it is.
      const mine = memory.get(key);
      return mine === undefined || mine === stored;
    },
  };
}

/**
 * Whether a reload would still find the send recorded for this factory. False when the browser's storage is closed or
 * full: the record then lives only in this page view, and the page must tell the owner not to reload.
 */
export function sendSurvivesReload(store: SafeSendStore, factory: Address): boolean {
  return store.kept(pendingSendKey(factory));
}

/** The part of the Web Locks API this page uses: one holder of a name at a time, across every tab of the browser. */
export type SendLocks = { request<T>(name: string, run: () => T | Promise<T>): Promise<T> };

/**
 * The last step before the wallet opens. The checks before a send take about ten seconds, and another tab may have
 * asked the wallet in that time, so this looks for an unresolved send once more and records this one only when there
 * is none. With `locks`, the look and the record are one step that all tabs of the browser take in turn, so two tabs
 * can never both record a send. Without them (an old browser) the two are still done together, with nothing awaited
 * in between.
 *
 * `claimed: false` carries the other send's `until`: the caller must only verify, as for any unresolved send.
 */
export async function claimSend(
  store: SendStore,
  factory: Address,
  validUntil: number,
  nowSeconds: number,
  locks?: SendLocks,
): Promise<{ claimed: true } | { claimed: false; until: number }> {
  const claim = (): { claimed: true } | { claimed: false; until: number } => {
    const pending = pendingSend(store, factory, nowSeconds);
    if (pending && !pending.expired) return { claimed: false, until: pending.until };
    rememberSend(store, factory, validUntil);
    return { claimed: true };
  };
  return underSendLock(factory, locks, claim);
}

/**
 * Gives up a send this page recorded with `claimSend` and then did not make (the page was left, or the wallet
 * refused it). Only the record of that very claim is removed: if it has expired meanwhile and another tab has
 * recorded a send of its own, that tab's record stays. Under the same lock as the claim.
 */
export async function releaseSend(store: SendStore, factory: Address, validUntil: number, locks?: SendLocks): Promise<void> {
  await underSendLock(factory, locks, () => {
    const raw = store.getItem(pendingSendKey(factory));
    if (!raw) return;
    try {
      if ((JSON.parse(raw) as { validUntil?: unknown } | null)?.validUntil !== validUntil) return;
    } catch {
      return;
    }
    forgetSend(store, factory);
  });
}

/**
 * Runs `step` under the factory's lock. A browser whose storage is closed can have Web Locks and still refuse the
 * request (SecurityError) before the step has run: the step then runs without the lock, as in a browser without
 * Web Locks, because this page must still be able to deploy there. A failure of the step itself is passed on.
 */
async function underSendLock<T>(factory: Address, locks: SendLocks | undefined, step: () => T): Promise<T> {
  if (!locks) return step();
  let ran = false;
  try {
    return await locks.request(`factory-deploy:send:${factory.toRawString()}`, () => {
      ran = true;
      return step();
    });
  } catch (err) {
    if (ran) throw err;
    return step();
  }
}

/** Called before the wallet is asked: from now until it is refused, seen on-chain or expired, this send is unresolved. */
export function rememberSend(store: SendStore, factory: Address, validUntil: number): void {
  store.setItem(pendingSendKey(factory), JSON.stringify({ validUntil }));
}

export function forgetSend(store: SendStore, factory: Address): void {
  store.removeItem(pendingSendKey(factory));
}

/**
 * The send this page asked a wallet for and that nothing has resolved, for this factory: `until` is the time
 * (unix seconds) up to which it may still reach the network, and `expired` says that time has passed. While it
 * has not, the page must only verify and never offer a second send. Null when there is none.
 */
export function pendingSend(store: SendStore, factory: Address, nowSeconds: number): { until: number; expired: boolean } | null {
  const raw = store.getItem(pendingSendKey(factory));
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as { validUntil?: unknown } | null;
    if (typeof saved?.validUntil !== 'number' || !Number.isFinite(saved.validUntil)) return null;
    const until = saved.validUntil + SEND_EXPIRY_MARGIN_SECONDS;
    return { until, expired: nowSeconds > until };
  } catch {
    return null;
  }
}
