import type { LabId } from '@lab/sim';

/** Shapes shared by the API and the browser. Types only. */
export type LabState = 'locked' | 'open' | 'closed';
export type WorkshopStatus = 'waiting' | 'running' | 'ended';
export type WorkshopId = 'test' | 'live';

export interface Me {
  engineerId: string;
  name: string;
  branch: string;
  year: string;
  seed: string;
}

export interface Notice {
  id: number;
  text: string;
  at: string;
}

export interface MissionProgress {
  attempts: number;
  passed: boolean;
  hints: number;
  last: unknown;
}

export interface FullState {
  v: number;
  registered: number;
  me: Me;
  workshop: { name: string; isTest: boolean; status: WorkshopStatus };
  labs: Record<LabId, LabState>;
  /** Seconds left of "eyes on the front". 0 when it is off. */
  attentionS: number;
  /** This student is waiting for help. */
  help: boolean;
  announcements: Notice[];
  progress: Partial<Record<LabId, Record<number, MissionProgress>>>;
}
/** Sent when the student already has the current version. */
export interface SameState {
  v: number;
  registered: number;
  help: boolean;
}

export interface Joined extends FullState {
  rejoinCode: string;
}

export interface SubmissionInput {
  id: string;
  lab: LabId;
  mission: number;
  inputs: unknown;
  hints: number;
  /** Seconds since it was made. Laptop clocks can be wrong, so no times are sent. */
  ageS: number;
}
export type Verdict = { id: string; accepted: true; passed: boolean; late: boolean } | { id: string; accepted: false; reason: string };

export interface ApiProblem {
  error: string;
  message: string;
}

export interface AdminParticipant {
  id: string;
  engineerId: string;
  name: string;
  branch: string;
  year: string;
  online: boolean;
  /** Seconds since they asked for help, or null. */
  helpS: number | null;
  labs: Partial<Record<LabId, { attempts: number; passed: number[] }>>;
}

export interface Overview {
  workshop: { id: WorkshopId; name: string; isTest: boolean; status: WorkshopStatus; eventCode: string; registrationOpen: boolean; attentionS: number };
  labs: { id: LabId; name: string; state: LabState; started: number; completed: number }[];
  participants: AdminParticipant[];
  announcements: Notice[];
}

export type AdminAction =
  | { action: 'lab'; lab: LabId; state: LabState }
  | { action: 'announce'; text: string }
  | { action: 'attention'; on: boolean }
  | { action: 'helped'; id: string }
  | { action: 'registration'; open: boolean }
  | { action: 'code'; code: string }
  | { action: 'end' }
  | { action: 'reopen' }
  | { action: 'reset' };

/** Class results. Contains no names or IDs, because it is projected. */
export interface ClassResults {
  missions: { lab: LabId; mission: number; tried: number; passed: number; /** Median tries up to the first pass. */ typicalTries: number | null }[];
  /** Lab 2, Mission 3: error of each student's first answer from their own true position, km. */
  errorsKm: { x: number; y: number }[];
  /** Lab 3, Mission 1: how many first answers named the faulty satellite. */
  firstFinds: { found: number; total: number };
}

export const EXPORTS = ['attendance', 'completion', 'submissions', 'summary'] as const;
export type ExportKind = (typeof EXPORTS)[number];
