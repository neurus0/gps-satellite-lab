import type { LabId } from '@lab/sim';
import { createContext, useContext, useState } from 'react';
import { sendAttempt, useStudent } from '../student/student';
import { fresh, STORES, useProgress, withAttempt, type LabProgress } from './progress';

/** Who is using a lab, and where their work goes. */
export interface LabSession<I = unknown> {
  lab: LabId;
  progress: LabProgress<I>;
  /** Only the instructor gets Free play. Students work through the missions. */
  instructor: boolean;
  closed: boolean;
  attempt: (mission: number, inputs: I, passed: boolean) => void;
  openHint: (mission: number, hint: number) => void;
  setRound: (mission: number, round: number) => void;
  /** The warm-up before this mission has been answered. */
  setReady: (mission: number) => void;
}

const Session = createContext<LabSession | null>(null);
export const SessionProvider = Session.Provider;
export const useSession = <I = unknown>() => useContext(Session) as unknown as LabSession<I>;

const changes = (update: (change: (p: LabProgress) => LabProgress) => void) => ({
  openHint: (mission: number, hint: number) => update((p) => ({ ...p, hints: { ...p.hints, [mission]: hint } })),
  setRound: (mission: number, round: number) => update((p) => ({ ...p, rounds: { ...p.rounds, [mission]: round } })),
  setReady: (mission: number) => update((p) => ({ ...p, ready: { ...p.ready, [mission]: true } })),
});

export function useStudentSession(lab: LabId): LabSession {
  const progress = useProgress(lab);
  const closed = useStudent().state?.labs[lab] === 'closed';
  return {
    lab, progress, instructor: false, closed, ...changes(STORES[lab].update),
    attempt: (mission, inputs, passed) => sendAttempt(lab, mission, inputs, progress.hints[mission] ?? 0, passed),
  };
}

/** Nothing is sent or saved. */
export function useInstructorSession(lab: LabId): LabSession {
  const [progress, setProgress] = useState<LabProgress>(() => fresh('instructor'));
  return {
    lab, progress, instructor: true, closed: false, ...changes(setProgress),
    attempt: (mission, inputs, passed) => setProgress((p) => withAttempt(p, lab, mission, crypto.randomUUID(), inputs, passed)),
  };
}
