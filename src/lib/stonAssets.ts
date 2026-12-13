import { Address } from '@ton/core';

/** STON.fi's public list of the assets it trades. */
export const STON_ASSETS = 'https://api.ston.fi/v1/assets';

export type StonAsset = {
  contract_address: string;
  display_name?: string;
  symbol?: string;
  dex_usd_price?: string;
  image_url?: string;
  third_party_usd_price?: string;
};

/** A list read this recently is reused, so pages and retries do not download it again. */
const REUSE_MS = 60_000;
let kept: { at: number; list: StonAsset[] } | null = null;

/** STON.fi's asset list. Throws when STON.fi cannot be read; a failed read is never kept. */
export async function fetchStonAssets(now = Date.now()): Promise<StonAsset[]> {
  if (kept && now - kept.at < REUSE_MS) return kept.list;
  const res = await fetch(STON_ASSETS);
  if (!res.ok) throw new Error(`STON.fi answered ${res.status}`);
  const data = (await res.json()) as { asset_list?: unknown };
  const list = Array.isArray(data.asset_list) ? (data.asset_list as StonAsset[]).filter((a) => typeof a?.contract_address === 'string') : [];
  kept = { at: now, list };
  return list;
}

/** Forgets the kept list (tests). */
export function forgetStonAssets(): void {
  kept = null;
}

/** The asset's USD price from STON.fi, 0 when it has none. */
export function stonPriceUsd(a: StonAsset): number {
  const p = parseFloat(a.dex_usd_price ?? a.third_party_usd_price ?? '0');
  return Number.isFinite(p) && p > 0 ? p : 0;
}

/** The raw form of a TON address, or null when the text is not one. */
export function rawAddress(address: string): string | null {
  try {
    return Address.parse(address).toRawString();
  } catch {
    return null;
  }
}

/** The listed asset at this address, in any address form, or undefined. Not an address: undefined. */
export function findStonAsset(list: readonly StonAsset[], address: string): StonAsset | undefined {
  const want = rawAddress(address);
  if (!want) return undefined;
  return list.find((a) => rawAddress(a.contract_address) === want);
}
