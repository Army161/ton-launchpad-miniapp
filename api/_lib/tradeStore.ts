import { Address } from '@ton/core';
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { emptyIndex, validIndex, type TradeIndex } from './trades.js';

/**
 * Where each token's trade index lives between invocations (ADR-015): one JSON file per token in the project's Vercel
 * Blob store, at `trades/v1/<deployment env>/<network>/<wc>_<hash>.json`. The deployment env keeps preview and
 * production indexes apart when they share a store. Reads skip the CDN (`useCache: false`) so every instance sees the
 * latest version; writes are conditional on the version read (`ifMatch`), so two instances never interleave halves of
 * an index. A write that loses that race is dropped: the winner read the same chain, and the next request merges
 * whatever is still missing, because indexing is idempotent.
 *
 * The data is public chain data (the same events any explorer shows), so the store's public access is fine.
 * Without BLOB_READ_WRITE_TOKEN (local dev, a preview without the store) the index lives in instance memory only.
 */

export type StoredIndex = {
  index: TradeIndex;
  /** ETag of the stored version this was read from; null when nothing is stored yet. */
  etag: string | null;
  /** False when the store could not be read: then nothing may be written, or a fuller index could be overwritten. */
  writable: boolean;
};

export type BlobGet = typeof get;
export type BlobPut = typeof put;

export type TradeStore = {
  load(token: Address, network: string): Promise<StoredIndex>;
  save(stored: StoredIndex, network: string): Promise<void>;
};

export function indexPath(token: Address, network: string, env = process.env.VERCEL_ENV || 'local'): string {
  return `trades/v1/${env}/${network}/${token.workChain}_${token.hash.toString('hex')}.json`;
}

const cloneIndex = (index: TradeIndex): TradeIndex => structuredClone(index);

async function readJson(stream: ReadableStream<Uint8Array>): Promise<unknown> {
  return JSON.parse(await new Response(stream).text()) as unknown;
}

/**
 * A store on Vercel Blob with a per-instance copy in front of it. The copy is only a cache: each load asks Blob
 * whether the stored version changed (`ifNoneMatch`) and uses the copy when it did not. Every caller gets its own
 * clone, so concurrent requests on one instance never mutate one object.
 */
export function blobTradeStore(
  deps: { get: BlobGet; put: BlobPut; hasToken: () => boolean } = {
    get,
    put,
    hasToken: () => Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  },
): TradeStore {
  const memory = new Map<string, { index: TradeIndex; etag: string | null }>();

  return {
    async load(token, network) {
      const path = indexPath(token, network);
      const cached = memory.get(path);
      if (!deps.hasToken()) {
        return { index: cached ? cloneIndex(cached.index) : emptyIndex(token), etag: null, writable: true };
      }
      try {
        const res = await deps.get(path, {
          access: 'public',
          useCache: false,
          ...(cached?.etag ? { ifNoneMatch: cached.etag } : {}),
        });
        if (!res) {
          memory.delete(path);
          return { index: emptyIndex(token), etag: null, writable: true };
        }
        if (res.statusCode === 304 && cached) {
          return { index: cloneIndex(cached.index), etag: cached.etag, writable: true };
        }
        if (res.statusCode !== 200) throw new Error(`unexpected status ${res.statusCode}`);
        const index = validIndex(await readJson(res.stream), token);
        if (!index) {
          // Another version or a damaged file: rebuild it from the chain and replace it.
          console.warn('[trades] stored index not usable, rebuilding');
          return { index: emptyIndex(token), etag: res.blob.etag, writable: true };
        }
        memory.set(path, { index: cloneIndex(index), etag: res.blob.etag });
        return { index, etag: res.blob.etag, writable: true };
      } catch (err) {
        console.warn('[trades] index not read:', err instanceof Error ? err.message : 'unknown error');
        return { index: cached ? cloneIndex(cached.index) : emptyIndex(token), etag: null, writable: false };
      }
    },

    async save(stored, network) {
      if (!stored.writable) return;
      const token = Address.parseRaw(stored.index.token);
      const path = indexPath(token, network);
      if (!deps.hasToken()) {
        memory.set(path, { index: cloneIndex(stored.index), etag: null });
        return;
      }
      try {
        const result = await deps.put(path, JSON.stringify(stored.index), {
          access: 'public',
          addRandomSuffix: false,
          contentType: 'application/json',
          cacheControlMaxAge: 60,
          // With no ETag the file did not exist when it was read: create it only if it still does not, so two
          // instances that both started empty cannot overwrite each other.
          ...(stored.etag ? { ifMatch: stored.etag } : { allowOverwrite: false }),
        });
        memory.set(path, { index: cloneIndex(stored.index), etag: result.etag ?? null });
      } catch (err) {
        memory.delete(path);
        if (err instanceof BlobPreconditionFailedError) return; // another instance saved first; see the module comment
        console.warn('[trades] index not saved:', err instanceof Error ? err.message : 'unknown error');
      }
    },
  };
}
