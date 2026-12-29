import { useSyncExternalStore } from 'react';
import type { MissionProgress, Verdict } from '@lab/server/types';
import type { OrbitMissionId, Release } from '@lab/sim';

type PerMission<T> = Partial<Record<OrbitMissionId, T>>;

/** Lab 1 progress, kept on this laptop so a refresh or a lost connection loses nothing. */
export interface OrbitProgress {
  /** From the server. It decides this student's mission numbers. */
  seed: string;
  passed: PerMission<true>;
  attempts: PerMission<number>;
  /** Most hints opened. */
  hints: PerMission<number>;
  last: PerMission<Release>;
  /** The latest attempt at each mission, and what the server said. No verdict yet means Provisional. */
  latest: PerMission<{ id: string; verdict?: Verdict }>;
  /** The attempt behind each pass, so a rejected one can be taken back. */
  passedBy: PerMission<string>;
}

const KEY = 'lab-1';
const fresh = (seed = ''): OrbitProgress => ({ seed, passed: {}, attempts: {}, hints: {}, last: {}, latest: {}, passedBy: {} });

function read(): OrbitProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<OrbitProgress> | null;
    if (typeof saved?.seed === 'string') return { ...fresh(), ...saved };
  } catch {
    // Blocked or damaged storage: carry on with a new start.
  }
  return fresh();
}

let current = read();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return; // Another tab of the same student moved on.
  current = read();
  tell();
});

export function updateProgress(change: (p: OrbitProgress) => Partial<OrbitProgress>) {
  current = { ...current, ...change(current) };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage is full or blocked. The lab still works until the page closes.
  }
  tell();
}

/** Bring in what the server knows. A different seed means a different student, so start again. */
export function adoptOrbits(seed: string, server: Record<number, MissionProgress> = {}) {
  updateProgress((p) => {
    const next = structuredClone(p.seed === seed ? p : fresh(seed));
    for (const [key, m] of Object.entries(server)) {
      const id = Number(key) as OrbitMissionId;
      if (m.passed) next.passed[id] = true;
      next.attempts[id] = Math.max(next.attempts[id] ?? 0, m.attempts);
      next.hints[id] = Math.max(next.hints[id] ?? 0, m.hints);
      next.last[id] ??= m.last as Release;
    }
    return next;
  });
}

export function recordAttempt(mission: OrbitMissionId, id: string, release: Release, passed: boolean) {
  updateProgress((p) => ({
    attempts: { ...p.attempts, [mission]: (p.attempts[mission] ?? 0) + 1 },
    last: { ...p.last, [mission]: release },
    latest: { ...p.latest, [mission]: { id } },
    ...(passed && !p.passed[mission] ? { passed: { ...p.passed, [mission]: true }, passedBy: { ...p.passedBy, [mission]: id } } : {}),
  }));
}

/** The server's result is the official one. */
export function recordVerdict(mission: OrbitMissionId, verdict: Verdict) {
  updateProgress((p) => {
    const next = structuredClone(p);
    if (next.latest[mission]?.id === verdict.id) next.latest[mission] = { id: verdict.id, verdict };
    const good = verdict.accepted && verdict.passed;
    if (good) next.passed[mission] = true;
    else if (next.passedBy[mission] === verdict.id) delete next.passed[mission];
    return next;
  });
}

export const useProgress = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
  );
