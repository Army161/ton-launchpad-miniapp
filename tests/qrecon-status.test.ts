import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler, {
  DEFAULT_QRECON_API_URL,
  MAX_UPSTREAM_BYTES,
  parseQreconEntropy,
  parseQreconStatus,
  resolveUpstreamBaseUrl,
  UPSTREAM_TIMEOUT_MS,
} from '../api/qrecon-status';

type Answer = { status: number; headers: Record<string, string>; body: unknown };

const VALID_TIP = 'd5ac9995290a9f36685832645be2d1c4946903772a5fda56b5556e38f67054ac';
const VALID_BEACON = 'd2e1a6a1f02bd1d5f2e7a65e411cbbf88b90437103712719427998bb1c1a7d3b';

const VALID_UPSTREAM_STATUS = {
  beacon: VALID_BEACON,
  block_time: 10,
  chain_id: 'qrecon-public-testnet-1',
  decimals: 8,
  empty_block_interval: 120,
  height: 11_785,
  is_validator: false,
  mempool: 0,
  name: 'QRECON Chain',
  network_type: 'public testnet (no monetary value)',
  // Internal loopback peer list that MUST NEVER be forwarded by the proxy.
  peers: ['http://127.0.0.1:9101', 'http://127.0.0.1:9102', 'http://127.0.0.1:9103'],
  quantum: {
    epoch_blocks: 118,
    epoch_length: 100,
    hardware_seeded_epochs: 24,
    simulated_epochs: 94,
  },
  server_time: 1_796_884_925,
  signature_scheme: 'ML-DSA-65 (FIPS 204)',
  ticker: 'QRN',
  tip_hash: VALID_TIP,
  tip_time: 1_796_884_903,
  validators: 3,
};

const VALID_UPSTREAM_ENTROPY = {
  chain: {
    epoch_blocks: 118,
    epoch_length: 100,
    hardware_seeded_epochs: 24,
    simulated_epochs: 94,
  },
  note: 'full node: no local entropy pool',
};

async function callHandler(method = 'GET'): Promise<Answer> {
  const answer: Answer = { status: 200, headers: {}, body: undefined };
  const res = {
    setHeader(name: string, value: string) {
      answer.headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      answer.status = code;
      return res;
    },
    json(body: unknown) {
      answer.body = body;
      return res;
    },
  };
  await handler({ method } as unknown as VercelRequest, res as unknown as VercelResponse);
  return answer;
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const origQreconUrl = process.env.QRECON_API_URL;

beforeEach(() => {
  delete process.env.QRECON_API_URL;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  if (origQreconUrl === undefined) delete process.env.QRECON_API_URL;
  else process.env.QRECON_API_URL = origQreconUrl;
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('resolveUpstreamBaseUrl (SSRF guard)', () => {
  it('defaults to the public QRECON testnet explorer when unset or blank', () => {
    expect(resolveUpstreamBaseUrl(undefined)).toBe(DEFAULT_QRECON_API_URL);
    expect(resolveUpstreamBaseUrl('   ')).toBe(DEFAULT_QRECON_API_URL);
  });

  it('accepts a clean public HTTPS origin', () => {
    expect(resolveUpstreamBaseUrl('https://explorer.qrecon.org/')).toBe('https://explorer.qrecon.org');
  });

  it('rejects HTTP, credentials, query/hash, IP literals, loopback, and local/internal domains', () => {
    const bad = [
      'http://fpsx6h4ncm6q.ample.run',
      'https://user:pass@explorer.qrecon.org',
      'https://explorer.qrecon.org/?foo=1',
      'https://explorer.qrecon.org/#frag',
      'https://127.0.0.1',
      'https://169.254.169.254',
      'https://10.0.0.1',
      'https://[::1]',
      'https://localhost',
      'https://node.local',
      'https://metadata.google.internal',
      'https://bad..example.com',
      'not-a-url',
    ];
    for (const url of bad) {
      expect(resolveUpstreamBaseUrl(url)).toBeNull();
    }
  });
});

describe('strict schema parsers', () => {
  it('validates a legitimate status payload and drops internal peers/extra keys', () => {
    const parsed = parseQreconStatus(VALID_UPSTREAM_STATUS);
    expect(parsed).not.toBeNull();
    expect(parsed?.chainId).toBe('qrecon-public-testnet-1');
    expect(parsed?.height).toBe(11_785);
    expect(parsed?.quantum).toEqual({
      epochBlocks: 118,
      epochLength: 100,
      hardwareSeededEpochs: 24,
      simulatedEpochs: 94,
    });
    expect(JSON.stringify(parsed)).not.toContain('127.0.0.1');
    expect(JSON.stringify(parsed)).not.toContain('peers');
  });

  it('rejects HTML injection, bad hashes, negative heights, and inconsistent entropy counts', () => {
    expect(parseQreconStatus(null)).toBeNull();
    expect(parseQreconStatus([])).toBeNull();
    expect(parseQreconStatus({ ...VALID_UPSTREAM_STATUS, tip_hash: 'not-hex' })).toBeNull();
    expect(parseQreconStatus({ ...VALID_UPSTREAM_STATUS, beacon: 'a'.repeat(63) })).toBeNull();
    expect(parseQreconStatus({ ...VALID_UPSTREAM_STATUS, height: -1 })).toBeNull();
    expect(parseQreconStatus({ ...VALID_UPSTREAM_STATUS, height: 1.5 })).toBeNull();
    expect(parseQreconStatus({ ...VALID_UPSTREAM_STATUS, name: '<img src=x onerror=1>' })).toBeNull();
    expect(parseQreconStatus({ ...VALID_UPSTREAM_STATUS, chain_id: 'bad/chain' })).toBeNull();
    expect(
      parseQreconStatus({
        ...VALID_UPSTREAM_STATUS,
        quantum: {
          epoch_blocks: 10,
          epoch_length: 100,
          hardware_seeded_epochs: 8,
          simulated_epochs: 5,
        },
      }),
    ).toBeNull();
    expect(parseQreconEntropy({ chain: { epoch_blocks: 1, epoch_length: 0, hardware_seeded_epochs: 0, simulated_epochs: 1 } })).toBeNull();
  });
});

describe('GET /api/qrecon-status', () => {
  it('returns validated testnet telemetry with safe headers and never exposes internal peers', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.endsWith('/api/status')) return Promise.resolve(jsonResponse(VALID_UPSTREAM_STATUS));
      if (url.endsWith('/api/entropy')) return Promise.resolve(jsonResponse(VALID_UPSTREAM_ENTROPY));
      return Promise.resolve(new Response('not found', { status: 404 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const answer = await callHandler('GET');
    expect(answer.status).toBe(200);
    expect(answer.headers['cache-control']).toBe('s-maxage=15, stale-while-revalidate=30');
    expect(answer.headers['x-content-type-options']).toBe('nosniff');
    expect(answer.headers['referrer-policy']).toBe('no-referrer');
    expect(answer.headers['x-qrecon-network-type']).toBe('testnet');
    expect(answer.headers['x-qrecon-chain-id']).toBe('qrecon-public-testnet-1');
    expect(answer.headers['x-qrecon-tip-height']).toBe('11785');

    expect(answer.body).toMatchObject({
      ok: true,
      degraded: false,
      partial: false,
      readiness: 'testnet',
      chainId: 'qrecon-public-testnet-1',
      height: 11_785,
      validators: 3,
      signatureScheme: 'ML-DSA-65 (FIPS 204)',
      entropy: {
        epochBlocks: 118,
        epochLength: 100,
        hardwareSeededEpochs: 24,
        simulatedEpochs: 94,
        hardwareShareBps: 2034,
        provenanceLevel: 'operator-attested-qpu',
        crossChecked: true,
      },
    });
    expect(JSON.stringify(answer.body)).not.toContain('127.0.0.1');
    expect(JSON.stringify(answer.body)).not.toContain('peers');
  });

  it('degrades partially with shorter cache when /api/entropy fails while /api/status succeeds', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.endsWith('/api/status')
          ? Promise.resolve(jsonResponse(VALID_UPSTREAM_STATUS))
          : Promise.resolve(new Response('upstream error', { status: 502 })),
      ),
    );

    const answer = await callHandler('GET');
    expect(answer.status).toBe(200);
    expect(answer.headers['cache-control']).toBe('s-maxage=5, stale-while-revalidate=15');
    expect(answer.body).toMatchObject({
      ok: true,
      degraded: false,
      partial: true,
      entropy: {
        hardwareSeededEpochs: 24,
        simulatedEpochs: 94,
        crossChecked: false,
      },
    });
  });

  it('rejects non-GET/HEAD methods with 405 and no-store', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const answer = await callHandler('POST');
    expect(answer.status).toBe(405);
    expect(answer.headers['allow']).toBe('GET, HEAD');
    expect(answer.headers['cache-control']).toBe('no-store');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails safe with 503 and no-store on network error, HTTP 500, invalid JSON, schema mismatch, or oversized body', async () => {
    const failures: Array<() => Promise<Response>> = [
      () => Promise.reject(new TypeError('fetch failed')),
      () => Promise.resolve(new Response('secret stack trace', { status: 500 })),
      () => Promise.resolve(new Response('<html>502</html>', { status: 200 })),
      () => Promise.resolve(jsonResponse({ ...VALID_UPSTREAM_STATUS, height: 'broken' })),
      () =>
        Promise.resolve(
          new Response('x'.repeat(MAX_UPSTREAM_BYTES + 10), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        ),
    ];

    for (const respond of failures) {
      vi.stubGlobal('fetch', vi.fn(respond));
      const answer = await callHandler('GET');
      expect(answer.status).toBe(503);
      expect(answer.headers['cache-control']).toBe('no-store');
      expect(answer.headers['retry-after']).toBe('5');
      expect(answer.headers['x-content-type-options']).toBe('nosniff');
      expect(answer.body).toEqual({
        ok: false,
        degraded: true,
        readiness: 'testnet',
        networkType: 'public testnet (no monetary value)',
        error: 'QRECON upstream temporarily unavailable',
      });
      expect(JSON.stringify(answer.body)).not.toContain('secret stack trace');
    }
  });

  it('cancels an oversized streamed body without Content-Length as soon as MAX_UPSTREAM_BYTES is exceeded', async () => {
    let chunksPulled = 0;
    let cancelled = false;
    const chunkSize = 16_384; // 16 KiB per chunk; 5th chunk crosses 64 KiB cap

    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.endsWith('/api/entropy')) {
          return Promise.resolve(jsonResponse(VALID_UPSTREAM_ENTROPY));
        }
        const stream = new ReadableStream<Uint8Array>({
          pull(controller) {
            chunksPulled += 1;
            if (chunksPulled > 20) {
              controller.close();
              return;
            }
            controller.enqueue(new Uint8Array(chunkSize).fill(0x78));
          },
          cancel() {
            cancelled = true;
          },
        });
        return Promise.resolve(
          new Response(stream, {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }),
    );

    const answer = await callHandler('GET');
    expect(answer.status).toBe(503);
    expect(answer.headers['cache-control']).toBe('no-store');
    expect(cancelled).toBe(true);
    // Must stop immediately at the chunk crossing 64 KiB rather than buffering all 20 chunks.
    expect(chunksPulled).toBeLessThanOrEqual(6);
  });

  it('aborts stalled upstream fetches at UPSTREAM_TIMEOUT_MS and returns 503 degraded', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        const sig = init?.signal;
        if (sig) signals.push(sig);
        return new Promise<Response>((_resolve, reject) => {
          sig?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        });
      }),
    );

    const pending = callHandler('GET');
    await vi.advanceTimersByTimeAsync(UPSTREAM_TIMEOUT_MS);
    const answer = await pending;

    expect(answer.status).toBe(503);
    expect(answer.headers['cache-control']).toBe('no-store');
    expect(signals.length).toBe(2);
    expect(signals.every((s) => s.aborted)).toBe(true);
  });

  it('fails closed without calling fetch when QRECON_API_URL fails SSRF validation', async () => {
    process.env.QRECON_API_URL = 'http://169.254.169.254';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const answer = await callHandler('GET');
    expect(answer.status).toBe(503);
    expect(answer.headers['cache-control']).toBe('no-store');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
