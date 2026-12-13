import { useSyncExternalStore } from 'react';

/**
 * A JSON value kept in localStorage under one key, readable as a React hook. Storage may be unavailable (private
 * mode, a full quota, the node test runner): reads fall back to the default and writes report false, never throw.
 * Views in this tab hear about a write through a window event; other tabs through the browser's `storage` event.
 */
export type LocalStore<T> = {
  read: () => T;
  write: (value: T) => boolean;
  subscribe: (fn: () => void) => () => void;
  use: () => T;
};

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function localStore<T>(key: string, fallback: T, parse: (raw: unknown) => T): LocalStore<T> {
  const event = `lp-store:${key}`;
  // useSyncExternalStore needs the same object back while storage has not changed.
  let cachedRaw: string | null | undefined;
  let cachedValue: T = fallback;

  const read = (): T => {
    let raw: string | null = null;
    try {
      raw = storage()?.getItem(key) ?? null;
    } catch {
      raw = null;
    }
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    try {
      cachedValue = raw === null ? fallback : parse(JSON.parse(raw));
    } catch {
      cachedValue = fallback;
    }
    return cachedValue;
  };

  const write = (value: T): boolean => {
    const s = storage();
    if (!s) return false;
    try {
      s.setItem(key, JSON.stringify(value));
    } catch {
      return false;
    }
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(event));
    return true;
  };

  const subscribe = (fn: () => void) => {
    if (typeof window === 'undefined') return () => {};
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) fn();
    };
    window.addEventListener(event, fn);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(event, fn);
      window.removeEventListener('storage', onStorage);
    };
  };

  return { read, write, subscribe, use: () => useSyncExternalStore(subscribe, read, () => fallback) };
}
