import { useSyncExternalStore } from 'react';
import type { MissionProgress, Verdict } from '@lab/server/types';
import { LABS, roundAfter, type LabId } from '@lab/sim';

type PerMission<T> = Partial<Record<number, T>>;

/** One lab's progress, kept on this laptop so a refresh or a lost connection loses nothing. */
export interface LabProgress<I = unknown> {
  /** From the server. It decides this student's mission numbers. */
  seed: string;
  passed: PerMission<true>;
  attempts: PerMission<number>;
  /** Most hints opened. */
  hints: PerMission<number>;
  last: PerMission<I>;
  /** The latest attempt at each mission, and what the server said. No verdict yet means Provisional. */
  latest: PerMission<{ id: string; verdict?: Verdict }>;
  /** The attempt behind each pass, so a rejected one can be taken back. */
  passedBy: PerMission<string>;
  /** Which set of numbers each mission is on. */
  rounds: PerMission<number>;
  /** Warm-ups answered. */
  ready: PerMission<true>;
}

export const fresh = <I>(seed = ''): LabProgress<I> => ({ seed, passed: {}, attempts: {}, hints: {}, last: {}, latest: {}, passedBy: {}, rounds: {}, ready: {} });

export const withAttempt = <I>(p: LabProgress<I>, lab: LabId, mission: number, id: string, inputs: I, passed: boolean): LabProgress<I> => ({
  ...p,
  attempts: { ...p.attempts, [mission]: (p.attempts[mission] ?? 0) + 1 },
  last: { ...p.last, [mission]: inputs },
  latest: { ...p.latest, [mission]: { id } },
  rounds: { ...p.rounds, [mission]: roundAfter(lab, mission, inputs, passed) },
  ...(passed && !p.passed[mission] ? { passed: { ...p.passed, [mission]: true }, passedBy: { ...p.passedBy, [mission]: id } } : {}),
});

function makeStore(lab: LabId, key: string) {
  const read = (): LabProgress => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<LabProgress> | null;
      if (typeof saved?.seed === 'string') return { ...fresh(), ...saved };
    } catch {
      // Blocked or damaged storage: carry on with a new start.
    }
    return fresh();
  };
  let current = read();
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((l) => l());
  window.addEventListener('storage', (e) => {
    if (e.key !== key) return; // Another tab of the same student moved on.
    current = read();
    tell();
  });

  const update = (change: (p: LabProgress) => LabProgress) => {
    current = change(current);
    try {
      localStorage.setItem(key, JSON.stringify(current));
    } catch {
      // Storage is full or blocked. The lab still works until the page closes.
    }
    tell();
  };

  return {
    update,
    /** Bring in what the server knows. A different seed means a different student, so start again. */
    adopt: (seed: string, server: Record<number, MissionProgress> = {}) =>
      update((p) => {
        const next = structuredClone(p.seed === seed ? p : fresh(seed));
        for (const [name, m] of Object.entries(server)) {
          const id = Number(name);
          if (m.passed) next.passed[id] = true;
          next.attempts[id] = Math.max(next.attempts[id] ?? 0, m.attempts);
          next.hints[id] = Math.max(next.hints[id] ?? 0, m.hints);
          next.rounds[id] = Math.max(next.rounds[id] ?? 0, roundAfter(lab, id, m.last, m.passed));
          next.last[id] ??= m.last;
        }
        return next;
      }),
    /** The server's result is the official one. */
    verdict: (mission: number, verdict: Verdict) =>
      update((p) => {
        const next = structuredClone(p);
        if (next.latest[mission]?.id === verdict.id) next.latest[mission] = { id: verdict.id, verdict };
        if (verdict.accepted && verdict.passed) next.passed[mission] = true;
        else if (next.passedBy[mission] === verdict.id) delete next.passed[mission];
        return next;
      }),
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    get: () => current,
  };
}

export const STORES = Object.fromEntries(LABS.map((l, i) => [l.id, makeStore(l.id, `lab-${i + 1}`)])) as Record<LabId, ReturnType<typeof makeStore>>;

export const useProgress = (lab: LabId): LabProgress => useSyncExternalStore(STORES[lab].subscribe, STORES[lab].get);
