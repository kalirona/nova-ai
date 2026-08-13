/**
 * Shared external store for reading URL search params reactively.
 * Uses useSyncExternalStore to avoid setState-in-effect lint issues.
 */

import { useSyncExternalStore } from 'react';

const listeners: Array<() => void> = [];

function subscribe(callback: () => void) {
  listeners.push(callback);
  return () => {
    const idx = listeners.indexOf(callback);
    if (idx > -1) listeners.splice(idx, 1);
  };
}

function emit() {
  for (const l of listeners) l();
}

// Listen to native popstate
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', emit);
}

/** Push URL param changes and notify all subscribers. */
export function pushUrlParams(updates: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(updates)) {
    if (value === null) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
  }
  const newUrl = params.toString()
    ? `${window.location.pathname}?${params.toString()}`
    : window.location.pathname;
  window.history.pushState({}, '', newUrl);
  emit();
}

/** Clear all URL search params. */
export function clearUrlParams() {
  const params = new URLSearchParams(window.location.search);
  if (Array.from(params.keys()).length === 0) return;
  window.history.pushState({}, '', window.location.pathname);
  emit();
}

function getParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(key);
}

/** Hook: read a URL search param reactively. */
export function useUrlParam(key: string): string | null {
  return useSyncExternalStore(subscribe, () => getParam(key), () => null);
}
