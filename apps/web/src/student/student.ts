import { useSyncExternalStore } from 'react';
import type { FullState, Joined, SameState, SubmissionInput, Verdict } from '@lab/server/types';
import { LABS, type LabId } from '@lab/sim';
import { api, Refused } from '../api';
import { STORES, withAttempt } from '../labs/progress';

/**
 * Who this student is, and what Mission Control last said. Saved on the laptop, so a student who
 * loses the network keeps working in every lab that was already open.
 */
export interface Student {
  state: FullState | null;
  rejoinCode: string | null;
  /** The student has confirmed that they wrote the code down. */
  codeSaved: boolean;
  /** 'checking' until the first answer. 'signed-out' means the server no longer knows this laptop. */
  link: 'checking' | 'online' | 'offline' | 'signed-out';
  /** Attempts waiting to be sent. */
  waiting: number;
  /** "Eyes on the front" lasts until this time on this laptop's clock. 0 when off. */
  attentionUntil: number;
}

const KEY = 'student';
const OUT = 'out:';
type Saved = Pick<Student, 'state' | 'rejoinCode' | 'codeSaved' | 'attentionUntil'>;

const readJson = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // Storage is blocked or full.
  }
};

/* ---- Attempts waiting to be sent. One storage entry each, so two open tabs can't overwrite each other. */

interface Waiting {
  item: Omit<SubmissionInput, 'ageS'>;
  /** Whose attempt it is, in case the laptop is shared. */
  seed: string;
  madeAt: number;
}
/** Used only when the browser blocks storage. */
const unsaved = new Map<string, Waiting>();

function outbox(seed: string | undefined): Waiting[] {
  const all = [...unsaved.values()];
  try {
    for (const key of Object.keys(localStorage)) {
      const entry = key.startsWith(OUT) ? readJson<Waiting>(key) : null;
      if (entry) all.push(entry);
    }
  } catch {
    // Storage is blocked.
  }
  return all.filter((w) => w.seed === seed).sort((a, b) => a.madeAt - b.madeAt);
}
function forget(id: string) {
  unsaved.delete(id);
  try {
    localStorage.removeItem(OUT + id);
  } catch {
    // Storage is blocked.
  }
}

/* ---- The store */

/** A lab that this copy of the state has never heard of is locked. Saved states can be older than the app. */
const complete = <T extends FullState>(state: T): T => ({ ...state, labs: { ...Object.fromEntries(LABS.map((l) => [l.id, 'locked'])), ...state.labs } });
const untilOf = (state: FullState) => (state.attentionS > 0 ? Date.now() + state.attentionS * 1000 : 0);
const load = (): Saved => {
  const saved: Saved = { state: null, rejoinCode: null, codeSaved: false, attentionUntil: 0, ...readJson<Saved>(KEY) };
  return { ...saved, state: saved.state && complete(saved.state) };
};
const first = load();
let current: Student = { ...first, link: 'checking', waiting: outbox(first.state?.me.seed).length };
const listeners = new Set<() => void>();

function set(change: Partial<Student>) {
  current = { ...current, ...change };
  current.waiting = outbox(current.state?.me.seed).length;
  if ('state' in change || 'rejoinCode' in change || 'codeSaved' in change) {
    const { state, rejoinCode, codeSaved, attentionUntil } = current;
    write(KEY, { state, rejoinCode, codeSaved, attentionUntil } satisfies Saved);
  }
  listeners.forEach((l) => l());
}

export const useStudent = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
  );

window.addEventListener('storage', (e) => {
  if (e.key !== KEY && !e.key?.startsWith(OUT)) return;
  current = { ...current, ...load() };
  current.waiting = outbox(current.state?.me.seed).length;
  listeners.forEach((l) => l());
});

const adoptLabs = (state: FullState) => LABS.forEach((l) => STORES[l.id].adopt(state.me.seed, state.progress[l.id]));

function adopt(state: FullState) {
  adoptLabs(state);
  set({ state: complete(state), attentionUntil: untilOf(state), link: 'online' });
}

/* ---- Talking to Mission Control */

let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false;
let failures = 0;

/** About every 10 s, spread out so that 200 laptops don't ask together. Slower when hidden or failing. */
function schedule() {
  clearTimeout(timer);
  const base = failures ? Math.min(60, 5 * 2 ** failures) : document.hidden ? 30 : 10;
  timer = setTimeout(poll, base * (0.8 + Math.random() * 0.4) * 1000);
}

async function poll() {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  const before = current.state;
  try {
    const reply = await api<FullState | SameState>(`/state${before ? `?v=${before.v}` : ''}`);
    failures = 0;
    if (current.state !== before) return; // Registered or rejoined meanwhile. That answer is newer.
    if ('me' in reply) adopt(reply);
    else if (before && (reply.registered !== before.registered || reply.help !== before.help)) set({ state: { ...before, registered: reply.registered, help: reply.help }, link: 'online' });
    else if (current.link !== 'online') set({ link: 'online' });
    void flush();
  } catch (e) {
    if (current.state !== before) return;
    const signedOut = e instanceof Refused && e.status === 401;
    failures = signedOut ? 0 : failures + 1;
    const link = signedOut ? 'signed-out' : 'offline';
    if (current.link !== link) set({ link });
  } finally {
    busy = false;
    // Nobody to ask about until this laptop registers or rejoins.
    if (current.link !== 'signed-out') schedule();
  }
}

let flushing = false;
async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    for (;;) {
      const batch = outbox(current.state?.me.seed).slice(0, 20);
      if (!batch.length || current.link === 'signed-out') return;
      const items = batch.map((w): SubmissionInput => ({ ...w.item, ageS: Math.max(0, (Date.now() - w.madeAt) / 1000) }));
      const { results } = await api<{ results: Verdict[] }>('/submissions', { items });
      let settled = 0;
      for (const verdict of results) {
        const sent = batch.find((w) => w.item.id === verdict.id);
        if (!sent) continue;
        STORES[sent.item.lab].verdict(sent.item.mission, verdict);
        forget(verdict.id);
        settled++;
      }
      set({});
      if (!settled) return;
    }
  } catch (e) {
    // Kept. The next successful poll tries again.
    set({ link: e instanceof Refused && e.status === 401 ? 'signed-out' : 'offline' });
  } finally {
    flushing = false;
  }
}

/** Save an attempt at once, then send it whenever the network allows. */
export function sendAttempt(lab: LabId, mission: number, inputs: unknown, hints: number, passed: boolean) {
  const id = crypto.randomUUID();
  STORES[lab].update((p) => withAttempt(p, lab, mission, id, inputs, passed));
  const entry: Waiting = { item: { id, lab, mission, inputs, hints }, seed: current.state?.me.seed ?? '', madeAt: Date.now() };
  if (!write(OUT + id, entry)) unsaved.set(id, entry);
  set({});
  void flush();
}

/** Resolves only when Mission Control has it. */
export async function askForHelp(on: boolean) {
  const { help } = await api<{ help: boolean }>('/help', { on });
  if (current.state) set({ state: { ...current.state, help } });
}

/* ---- Registering */

export interface Details {
  name: string;
  branch: string;
  year: string;
  eventCode: string;
}

/** The same details keep the same key, so trying again after a lost reply can't register someone twice. */
function keyFor(details: Details, confirmNew: boolean): string {
  const about = JSON.stringify([details, confirmNew]);
  const saved = readJson<{ about: string; key: string }>('register-key');
  if (saved?.about === about) return saved.key;
  const key = crypto.randomUUID();
  write('register-key', { about, key });
  return key;
}

function joined(reply: Joined, codeSaved: boolean) {
  const { rejoinCode, ...state } = reply;
  try {
    localStorage.removeItem('register-key');
  } catch {
    // Storage is blocked.
  }
  adoptLabs(state);
  set({ state: complete(state), attentionUntil: untilOf(state), rejoinCode, codeSaved, link: 'online' });
  failures = 0;
  schedule();
  void flush();
}
export const register = async (details: Details, confirmNew = false) =>
  joined(await api<Joined>('/register', { ...details, confirmNew, key: keyFor(details, confirmNew) }), false);
export const rejoin = async (code: string) => joined(await api<Joined>('/rejoin', { code }), true);
export const confirmCodeSaved = () => set({ codeSaved: true });

export function startStudent() {
  const now = () => {
    failures = 0;
    void poll();
  };
  window.addEventListener('online', now);
  window.addEventListener('offline', () => current.link === 'online' && set({ link: 'offline' }));
  document.addEventListener('visibilitychange', () => !document.hidden && now());
  void poll();
}
