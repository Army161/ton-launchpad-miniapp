import { Address } from '@ton/core';

const publicOrigin = 'https://tonlaunchpad.app';
const origin =
  typeof window !== 'undefined' ? window.location.origin : publicOrigin;

// Public client configuration only. Secrets never go in VITE_* variables.
export const CONFIG = {
  // Prefer the verified domain on public entry points, even when a legacy build variable is set.
  manifestUrl: origin === publicOrigin || origin === 'https://www.tonlaunchpad.app' || origin === 'https://ton-launchpad-miniapp.vercel.app'
    ? `${publicOrigin}/tonconnect-manifest.json`
    : import.meta.env.VITE_MANIFEST_URL || `${origin}/tonconnect-manifest.json`,
  twaReturnUrl: import.meta.env.VITE_TWA_RETURN_URL || '',
  factoryAddress: import.meta.env.VITE_FACTORY_ADDRESS ?? '',
  tonApiBase: import.meta.env.VITE_TONAPI_BASE || 'https://tonapi.io',
  network: (import.meta.env.VITE_NETWORK === 'testnet' ? 'testnet' : 'mainnet') as 'mainnet' | 'testnet',
  /** Serves /deploy-factory, the one-time wallet-approved mainnet factory deploy. Off unless set to "on". */
  factoryDeployPage: import.meta.env.VITE_FACTORY_DEPLOY_PAGE === 'on',
  launchFee: 0.05,
  graduationTarget: 1500,
  tradeFeePercent: 2,
  creatorFeeShare: 60,
  platformFeeShare: 40,
  /** ADR-008: on a buy that names a referrer, the platform share splits 20 platform / 20 referrer. */
  referrerFeeShare: 20,
} as const;

export function isConfigured(): boolean {
  return Boolean(CONFIG.factoryAddress && CONFIG.factoryAddress !== 'PENDING_DEPLOY');
}

/** User-facing bounceable address for the configured network. */
export function friendlyAddress(a: Address): string {
  return a.toString({ bounceable: true, testOnly: CONFIG.network === 'testnet' });
}

/** Wallet address in the non-bounceable UQ… form wallets show; falls back to the input if it cannot be parsed. */
export function walletDisplayAddress(raw: string): string {
  try {
    return Address.parse(raw).toString({ bounceable: false, testOnly: CONFIG.network === 'testnet' });
  } catch {
    return raw;
  }
}

export function explorerUrl(address: string): string {
  return CONFIG.network === 'testnet' ? `https://testnet.tonviewer.com/${address}` : `https://tonviewer.com/${address}`;
}
