import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Read-only, strictly validated Vercel API proxy for public QRECON testnet status
 * (`GET /api/qrecon-status`, ADR-016).
 *
 * Security invariants:
 * - Read-only (GET/HEAD only); holds zero secrets and never accepts keys or seeds.
 * - Strict allowlist schema validation: strips internal fields such as upstream
 *   loopback `peers` and rejects malformed, HTML-injected, or oversized bodies.
 * - SSRF-hardened upstream URL resolution (HTTPS only, no credentials, no loopback
 *   or private IP literals, redirects refused).
 * - Fail-safe degradation: returns 503 with `Cache-Control: no-store` on upstream
 *   outage/timeout/schema failure — never throws and never invents chain data.
 */

export const DEFAULT_QRECON_API_URL = 'https://fpsx6h4ncm6q.ample.run';
export const UPSTREAM_TIMEOUT_MS = 5_000;
export const MAX_UPSTREAM_BYTES = 65_536;
export const FULL_CACHE_MS = 15_000;
export const PARTIAL_CACHE_MS = 5_000;
const FULL_CACHE = 's-maxage=15, stale-while-revalidate=30';
const PARTIAL_CACHE = 's-maxage=5, stale-while-revalidate=15';
const RETRY_AFTER_SECONDS = '5';
const FALLBACK_NETWORK_TYPE = 'public testnet (no monetary value)';

const HEX_64 = /^[0-9a-f]{64}$/i;
const CHAIN_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const TICKER_RE = /^[A-Z0-9]{1,16}$/;
const SAFE_ASCII = /^[\x20-\x7e]+$/;
const IPV4_LITERAL = /^\d{1,3}(\.\d{1,3}){3}$/;
const DNS_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ALL_DIGITS_RE = /^\d+$/;

export interface ValidatedEntropyCounts {
  epochBlocks: number;
  epochLength: number;
  hardwareSeededEpochs: number;
  simulatedEpochs: number;
}

export interface ValidatedQreconStatus {
  chainId: string;
  name: string;
  ticker: string;
  networkType: string;
  signatureScheme: string;
  height: number;
  tipHash: string;
  tipTime: number;
  serverTime: number;
  blockTimeSec: number;
  emptyBlockIntervalSec: number;
  validators: number;
  mempool: number;
  beacon: string;
  quantum: ValidatedEntropyCounts;
}

export interface ValidatedQreconEntropy {
  chain: ValidatedEntropyCounts;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isSafeNonNegInt(v: unknown, max = Number.MAX_SAFE_INTEGER): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
}

function isSafeText(v: unknown, maxLen: number): v is string {
  return (
    typeof v === 'string' &&
    v.length > 0 &&
    v.length <= maxLen &&
    SAFE_ASCII.test(v) &&
    !v.includes('<') &&
    !v.includes('>')
  );
}

function parseEntropyCounts(raw: unknown): ValidatedEntropyCounts | null {
  if (!isRecord(raw)) return null;
  const { epoch_blocks, epoch_length, hardware_seeded_epochs, simulated_epochs } = raw;
  if (
    !isSafeNonNegInt(epoch_blocks) ||
    !isSafeNonNegInt(epoch_length, 1_000_000) ||
    epoch_length < 1 ||
    !isSafeNonNegInt(hardware_seeded_epochs) ||
    !isSafeNonNegInt(simulated_epochs)
  ) {
    return null;
  }
  if (hardware_seeded_epochs + simulated_epochs > epoch_blocks) {
    return null;
  }
  return {
    epochBlocks: epoch_blocks,
    epochLength: epoch_length,
    hardwareSeededEpochs: hardware_seeded_epochs,
    simulatedEpochs: simulated_epochs,
  };
}

/** Validates upstream `/api/status` strictly, allowlisting only public safe fields. */
export function parseQreconStatus(raw: unknown): ValidatedQreconStatus | null {
  if (!isRecord(raw)) return null;
  const {
    chain_id,
    name,
    ticker,
    network_type,
    signature_scheme,
    height,
    tip_hash,
    tip_time,
    server_time,
    block_time,
    empty_block_interval,
    validators,
    mempool,
    beacon,
    quantum,
  } = raw;

  if (
    typeof chain_id !== 'string' ||
    !CHAIN_ID_RE.test(chain_id) ||
    !isSafeText(name, 64) ||
    typeof ticker !== 'string' ||
    !TICKER_RE.test(ticker) ||
    !isSafeText(network_type, 80) ||
    !isSafeText(signature_scheme, 64) ||
    !isSafeNonNegInt(height) ||
    typeof tip_hash !== 'string' ||
    !HEX_64.test(tip_hash) ||
    !isSafeNonNegInt(tip_time) ||
    !isSafeNonNegInt(server_time) ||
    !isSafeNonNegInt(block_time, 3_600) ||
    block_time < 1 ||
    !isSafeNonNegInt(empty_block_interval, 86_400) ||
    empty_block_interval < 1 ||
    !isSafeNonNegInt(validators, 1_000) ||
    validators < 1 ||
    !isSafeNonNegInt(mempool) ||
    typeof beacon !== 'string' ||
    !HEX_64.test(beacon)
  ) {
    return null;
  }

  const parsedQuantum = parseEntropyCounts(quantum);
  if (!parsedQuantum) return null;

  return {
    chainId: chain_id,
    name,
    ticker,
    networkType: network_type,
    signatureScheme: signature_scheme,
    height,
    tipHash: tip_hash.toLowerCase(),
    tipTime: tip_time,
    serverTime: server_time,
    blockTimeSec: block_time,
    emptyBlockIntervalSec: empty_block_interval,
    validators,
    mempool,
    beacon: beacon.toLowerCase(),
    quantum: parsedQuantum,
  };
}

/** Validates upstream `/api/entropy` strictly. */
export function parseQreconEntropy(raw: unknown): ValidatedQreconEntropy | null {
  if (!isRecord(raw)) return null;
  const chain = parseEntropyCounts(raw.chain);
  if (!chain) return null;
  return { chain };
}

/**
 * Resolves the upstream QRECON base URL with SSRF protections:
 * - Defaults to the public QRECON testnet explorer when unset/blank.
 * - Rejects non-HTTPS, embedded credentials, non-default ports, non-root paths,
 *   query/hash parts, IP literals, invalid/numeric DNS labels, and
 *   loopback/local/internal/arpa hostnames.
 */
export function resolveUpstreamBaseUrl(raw?: string): string | null {
  const candidate = (raw ?? '').trim();
  if (!candidate) return DEFAULT_QRECON_API_URL;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port !== '') return null;
  if (parsed.pathname !== '/') return null;
  if (parsed.search || parsed.hash) return null;

  const host = parsed.hostname.toLowerCase();
  if (!host || host.length > 253 || host.includes(':')) return null; // rejects IPv6 literals and empty/oversized hosts
  if (IPV4_LITERAL.test(host)) return null;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.localdomain') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return null;
  }
  const labels = host.split('.');
  if (labels.length < 2 || labels.some((l) => !DNS_LABEL_RE.test(l))) return null;
  if (ALL_DIGITS_RE.test(labels[labels.length - 1])) return null;

  return parsed.origin;
}

async function readBoundedBytes(
  response: Response,
  maxBytes: number,
  controller: AbortController,
): Promise<Uint8Array | null> {
  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer());
    return buf.byteLength > maxBytes ? null : buf;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        controller.abort();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function fetchJsonBounded(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      controller.abort();
      return null;
    }

    const declaredLen = response.headers.get('content-length');
    if (declaredLen !== null) {
      const n = Number(declaredLen);
      if (!Number.isFinite(n) || n < 0 || n > MAX_UPSTREAM_BYTES) {
        await response.body?.cancel().catch(() => undefined);
        controller.abort();
        return null;
      }
    }

    const bytes = await readBoundedBytes(response, MAX_UPSTREAM_BYTES, controller);
    if (!bytes) return null;
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface QreconStatusPayload {
  ok: true;
  degraded: false;
  partial: boolean;
  readiness: 'testnet';
  chainId: string;
  name: string;
  ticker: string;
  networkType: string;
  signatureScheme: string;
  height: number;
  tipHash: string;
  tipTime: number;
  serverTime: number;
  blockTimeSec: number;
  emptyBlockIntervalSec: number;
  validators: number;
  mempool: number;
  beacon: string;
  entropy: {
    epochBlocks: number;
    epochLength: number;
    hardwareSeededEpochs: number;
    simulatedEpochs: number;
    hardwareShareBps: number;
    provenanceLevel: 'operator-attested-qpu' | 'simulated-only';
    crossChecked: boolean;
  };
  fetchedAt: string;
}

let cachedSnapshot: { baseUrl: string; payload: QreconStatusPayload; expiresAt: number } | null = null;
let inFlightFetch: { baseUrl: string; promise: Promise<QreconStatusPayload | null> } | null = null;

/** Clears the in-instance response cache and in-flight coalescing slot (used by tests). */
export function resetQreconStatusCache() {
  cachedSnapshot = null;
  inFlightFetch = null;
}

function entropyCountsEqual(a: ValidatedEntropyCounts, b: ValidatedEntropyCounts): boolean {
  return (
    a.epochBlocks === b.epochBlocks &&
    a.epochLength === b.epochLength &&
    a.hardwareSeededEpochs === b.hardwareSeededEpochs &&
    a.simulatedEpochs === b.simulatedEpochs
  );
}

async function fetchSnapshot(baseUrl: string): Promise<QreconStatusPayload | null> {
  const [rawStatus, rawEntropy] = await Promise.all([
    fetchJsonBounded(`${baseUrl}/api/status`, UPSTREAM_TIMEOUT_MS),
    fetchJsonBounded(`${baseUrl}/api/entropy`, UPSTREAM_TIMEOUT_MS),
  ]);

  const status = parseQreconStatus(rawStatus);
  if (!status) return null;

  const entropy = parseQreconEntropy(rawEntropy);
  const crossChecked = entropy !== null && entropyCountsEqual(entropy.chain, status.quantum);
  const partial = !crossChecked;
  const counts = status.quantum;
  const hardwareShareBps =
    counts.epochBlocks > 0
      ? Math.round((counts.hardwareSeededEpochs * 10_000) / counts.epochBlocks)
      : 0;
  const provenanceLevel = counts.hardwareSeededEpochs > 0 ? 'operator-attested-qpu' : 'simulated-only';

  return {
    ok: true,
    degraded: false,
    partial,
    readiness: 'testnet',
    chainId: status.chainId,
    name: status.name,
    ticker: status.ticker,
    networkType: status.networkType,
    signatureScheme: status.signatureScheme,
    height: status.height,
    tipHash: status.tipHash,
    tipTime: status.tipTime,
    serverTime: status.serverTime,
    blockTimeSec: status.blockTimeSec,
    emptyBlockIntervalSec: status.emptyBlockIntervalSec,
    validators: status.validators,
    mempool: status.mempool,
    beacon: status.beacon,
    entropy: {
      epochBlocks: counts.epochBlocks,
      epochLength: counts.epochLength,
      hardwareSeededEpochs: counts.hardwareSeededEpochs,
      simulatedEpochs: counts.simulatedEpochs,
      hardwareShareBps,
      provenanceLevel,
      crossChecked,
    },
    fetchedAt: new Date().toISOString(),
  };
}

function loadSnapshotCoalesced(baseUrl: string): Promise<QreconStatusPayload | null> {
  const now = Date.now();
  if (cachedSnapshot && cachedSnapshot.baseUrl === baseUrl && now < cachedSnapshot.expiresAt) {
    return Promise.resolve(cachedSnapshot.payload);
  }
  if (inFlightFetch && inFlightFetch.baseUrl === baseUrl) {
    return inFlightFetch.promise;
  }
  const promise = fetchSnapshot(baseUrl)
    .then((payload) => {
      if (payload) {
        const ttl = payload.partial ? PARTIAL_CACHE_MS : FULL_CACHE_MS;
        cachedSnapshot = { baseUrl, payload, expiresAt: Date.now() + ttl };
      }
      return payload;
    })
    .finally(() => {
      if (inFlightFetch?.promise === promise) {
        inFlightFetch = null;
      }
    });
  inFlightFetch = { baseUrl, promise };
  return promise;
}

function setSecurityHeaders(res: VercelResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-QRECON-Network-Type', 'testnet');
}

function degradedResponse(res: VercelResponse, headOnly: boolean) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', RETRY_AFTER_SECONDS);
  if (headOnly) return res.status(503).end();
  return res.status(503).json({
    ok: false,
    degraded: true,
    readiness: 'testnet',
    networkType: FALLBACK_NETWORK_TYPE,
    error: 'QRECON upstream temporarily unavailable',
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setSecurityHeaders(res);

  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const headOnly = method === 'HEAD';

  const baseUrl = resolveUpstreamBaseUrl(process.env.QRECON_API_URL);
  if (!baseUrl) {
    console.warn('[qrecon-status] Invalid QRECON_API_URL configuration');
    return degradedResponse(res, headOnly);
  }

  const payload = await loadSnapshotCoalesced(baseUrl);
  if (!payload) {
    return degradedResponse(res, headOnly);
  }

  res.setHeader('Cache-Control', payload.partial ? PARTIAL_CACHE : FULL_CACHE);
  res.setHeader('X-QRECON-Chain-Id', payload.chainId);
  res.setHeader('X-QRECON-Tip-Height', String(payload.height));

  if (headOnly) return res.status(200).end();
  return res.status(200).json(payload);
}
