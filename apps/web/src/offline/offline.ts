import { useSyncExternalStore } from 'react';

export type OfflineState =
  | { kind: 'off' } // development server, or a browser without service workers
  | { kind: 'saving'; percent: number }
  | { kind: 'ready' }
  | { kind: 'stalled' };

interface Manifest {
  version: string;
  assets: { url: string; bytes: number }[];
}

let state: OfflineState = { kind: 'off' };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
function set(next: OfflineState) {
  if (JSON.stringify(next) === JSON.stringify(state)) return;
  state = next;
  listeners.forEach((l) => l());
}

export const useOffline = () => useSyncExternalStore(subscribe, () => state);

const subscribeOnline = (l: () => void) => {
  window.addEventListener('online', l);
  window.addEventListener('offline', l);
  return () => {
    window.removeEventListener('online', l);
    window.removeEventListener('offline', l);
  };
};
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);

/** Best share of any saved version that is really in the cache, by size. 1 means complete. */
async function savedShare(): Promise<number> {
  let best = 0;
  for (const name of await caches.keys()) {
    if (!name.startsWith('vsel-')) continue;
    const cache = await caches.open(name);
    const list = await cache.match('/__manifest');
    if (!list) continue;
    const { assets } = (await list.json()) as Manifest;
    const saved = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    const total = assets.reduce((n, a) => n + a.bytes, 0);
    const have = assets.reduce((n, a) => n + (saved.has(a.url) ? a.bytes : 0), 0);
    best = Math.max(best, have === total ? 1 : have / total);
  }
  return best;
}

let registration: ServiceWorkerRegistration | undefined;
let checking = false;

/** Follow the download until it finishes or fails. "Ready" is only ever set after looking in the cache. */
async function follow() {
  if (checking) return;
  checking = true;
  try {
    for (;;) {
      const share = await savedShare();
      if (share === 1 && registration?.active) return set({ kind: 'ready' });
      const busy = registration?.installing ?? registration?.waiting ?? registration?.active;
      if (!busy || (registration?.active && !registration.installing)) return set({ kind: 'stalled' });
      set({ kind: 'saving', percent: Math.floor(share * 100) });
      await new Promise((r) => setTimeout(r, 300));
    }
  } catch {
    set({ kind: 'stalled' });
  } finally {
    checking = false;
  }
}

async function register() {
  try {
    registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  } catch {
    // Offline, or the download broke. An already saved version still works.
    registration = await navigator.serviceWorker.getRegistration();
  }
  registration?.addEventListener('updatefound', watchUpdate);
  applyUpdate();
  await follow();
}

function watchUpdate() {
  const next = registration?.installing;
  next?.addEventListener('statechange', () => {
    if (next.state === 'installed') applyUpdate();
  });
}

export function startOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  set({ kind: 'saving', percent: 0 });
  // The first install also takes control of the page, but that needs no reload.
  let hadVersion = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadVersion && onDashboard()) window.location.reload();
    hadVersion = true;
  });
  void register();
  window.addEventListener('online', () => void register());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void follow();
  });
  setInterval(() => {
    if (state.kind === 'stalled' && navigator.onLine) void register();
  }, 20_000);
}

const onDashboard = () => window.location.pathname === '/';
let applying = false;

/**
 * Switch to a downloaded new version. Does nothing unless the student is on the dashboard.
 * Another open tab can hold it back, so keep asking for as long as the student stays here.
 */
export function applyUpdate() {
  if (applying) return;
  const ask = () => {
    const waiting = registration?.waiting;
    applying = Boolean(waiting && registration?.active && onDashboard());
    if (!applying) return;
    waiting!.postMessage('APPLY_UPDATE');
    setTimeout(ask, 1000);
  };
  ask();
}
