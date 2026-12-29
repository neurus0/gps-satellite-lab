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
  announcements: Notice[];
  progress: Partial<Record<LabId, Record<number, MissionProgress>>>;
}
/** Sent when the student already has the current version. */
export interface SameState {
  v: number;
  registered: number;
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
  labs: Partial<Record<LabId, { attempts: number; passed: number[] }>>;
}

export interface Overview {
  workshop: { id: WorkshopId; name: string; isTest: boolean; status: WorkshopStatus; eventCode: string; registrationOpen: boolean };
  labs: { id: LabId; name: string; state: LabState; started: number; completed: number }[];
  participants: AdminParticipant[];
  announcements: Notice[];
}

export type AdminAction =
  | { action: 'lab'; lab: LabId; state: LabState }
  | { action: 'announce'; text: string }
  | { action: 'registration'; open: boolean }
  | { action: 'code'; code: string }
  | { action: 'end' }
  | { action: 'reopen' }
  | { action: 'reset' };

export const EXPORTS = ['attendance', 'completion', 'submissions', 'summary'] as const;
export type ExportKind = (typeof EXPORTS)[number];
