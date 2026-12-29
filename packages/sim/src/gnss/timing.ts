import { noise, pickStep, randomFrom } from '../random.ts';
import { LIGHT_SPEED_M_S } from './positioning.ts';

/** Lab 3: a vertical slice, far-away satellites and three unknowns. Rules come from docs/labs/lab-3-timing.md. */
export const metresOf = (ns: number) => (ns * LIGHT_SPEED_M_S) / 1e9;
export const nanosecondsOf = (metres: number) => (metres * 1e9) / LIGHT_SPEED_M_S;

type Vec = [number, number, number];
const rad = (deg: number) => (deg * Math.PI) / 180;
/** Range error caused by a position error x (ground), y (height) and a clock error b. */
const rowOf = (elevationDeg: number): Vec => [-Math.cos(rad(elevationDeg)), -Math.sin(rad(elevationDeg)), 1];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Inverse of AᵀA, or null when the satellites can't fix a position. */
function cofactors(elevationsDeg: number[]): [Vec, Vec, Vec] | null {
  const n = [0, 1, 2].map((i) => [0, 1, 2].map((j) => elevationsDeg.reduce((s, e) => s + rowOf(e)[i]! * rowOf(e)[j]!, 0)));
  const c = (i: number, j: number) => {
    const [r, s] = [0, 1, 2].filter((v) => v !== i) as [number, number];
    const [p, q] = [0, 1, 2].filter((v) => v !== j) as [number, number];
    return ((i + j) % 2 ? -1 : 1) * (n[r]![p]! * n[s]![q]! - n[r]![q]! * n[s]![p]!);
  };
  const det = n[0]![0]! * c(0, 0) + n[0]![1]! * c(0, 1) + n[0]![2]! * c(0, 2);
  if (elevationsDeg.length < 3 || det < 1e-10) return null;
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => c(j, i) / det)) as [Vec, Vec, Vec];
}

/** Position dilution of precision: how much the layout magnifies range error. */
export function pdop(elevationsDeg: number[]): number {
  const q = cofactors(elevationsDeg);
  return q ? Math.sqrt(q[0][0] + q[1][1]) : Infinity;
}

export interface Fix {
  /** Position error, metres: along the ground and in height. */
  xM: number;
  yM: number;
  /** What the solution puts down to the receiver's clock, metres. */
  clockM: number;
  /** Measured minus calculated for every satellite, including those left out. */
  residualsM: number[];
  /** Root of the summed squared residuals of the satellites used. */
  totalM: number;
}

/** Least-squares solution from the satellites that are switched on. */
export function solveFix(elevationsDeg: number[], errorsM: number[], used: boolean[] = elevationsDeg.map(() => true)): Fix | null {
  const on = elevationsDeg.filter((_, i) => used[i]);
  const q = cofactors(on);
  if (!q) return null;
  const y: Vec = [0, 0, 0];
  elevationsDeg.forEach((e, i) => used[i] && rowOf(e).forEach((v, k) => (y[k]! += v * errorsM[i]!)));
  const s: Vec = [dot(q[0], y), dot(q[1], y), dot(q[2], y)];
  const residualsM = elevationsDeg.map((e, i) => errorsM[i]! - dot(rowOf(e), s));
  return { xM: s[0], yM: s[1], clockM: s[2], residualsM, totalM: Math.sqrt(residualsM.reduce((t, r, i) => t + (used[i] ? r * r : 0), 0)) };
}

/** Delay of a signal that crosses the atmosphere at a slant. */
export const slantDelayM = (zenithM: number, elevationDeg: number) => zenithM / Math.sin(rad(elevationDeg));

export type TimingMissionId = 1 | 2 | 3;
export const TIMING_MISSION_IDS: TimingMissionId[] = [1, 2, 3];
export const CORE_TIMING_MISSIONS: TimingMissionId[] = [1, 2];
export type Cause = 'clock' | 'reflection';

export interface TimingMission {
  id: TimingMissionId;
  /** Goes up after a failure in Missions 1 and 3, so the same fault can't be tried twice. */
  round: number;
  elevationsDeg: number[];
  /** Range errors, one list per moment. Mission 1 has a single moment and Mission 2 has none. */
  errorsM: number[][];
  /** Hidden until this fault is finished with, like everything below. */
  faulty?: number;
  faultM?: number;
  cause?: Cause;
  /** Lowest possible PDOP from four satellites. Mission 2 only. */
  bestPdop?: number;
}
/** Time between the moments in Mission 3. */
export const EPOCH_S = 30;
export const EPOCHS = 24;

export interface TimingAnswer {
  round: number;
  satellite?: number;
  /** Positive when the range is too long, so the signal seems late. */
  errorNs?: number;
  cause?: Cause;
  chosen?: number[];
}

function drawSky(random: () => number, count: number): number[] | null {
  const all: number[] = [];
  for (let tries = 0; all.length < count && tries < 200; tries++) {
    const e = pickStep(random, 15, 165, 1);
    if (all.every((o) => Math.abs(o - e) >= 12)) all.push(e);
  }
  return all.length === count ? all.sort((a, b) => a - b) : null;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const only = (count: number, skip: number) => Array.from({ length: count }, (_, i) => i !== skip);

/** Total residual over every moment when one satellite is left out. */
const totalWithout = (sky: number[], errorsM: number[][], skip: number) => Math.hypot(...errorsM.map((e) => solveFix(sky, e, only(sky.length, skip))?.totalM ?? Infinity));
/** Leaving out the faulty satellite must give clearly the best agreement. */
const isClear = (sky: number[], errorsM: number[][], faulty: number) => {
  const best = totalWithout(sky, errorsM, faulty);
  return sky.every((_, i) => i === faulty || totalWithout(sky, errorsM, i) >= 3 * best);
};
const spread = (v: number[]) => {
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  return Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length);
};

export function choicesOfFour(count: number): number[][] {
  const all: number[][] = [];
  for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) for (let c = b + 1; c < count; c++) for (let d = c + 1; d < count; d++) all.push([a, b, c, d]);
  return all;
}

function drawTiming(id: TimingMissionId, round: number, random: () => number): TimingMission | null {
  const sky = drawSky(random, id === 2 ? 8 : 6);
  if (!sky) return null;
  if (id === 2) return { id, round, elevationsDeg: sky, errorsM: [], bestPdop: Math.min(...choicesOfFour(8).map((four) => pdop(four.map((i) => sky[i]!)))) };

  if (id === 1) {
    const faulty = pickStep(random, 0, 5, 1);
    const faultM = pickStep(random, 30, 150, 1) * (random() < 0.5 ? -1 : 1);
    const errors = sky.map((_, i) => round1(noise(random, 2, 4) + (i === faulty ? faultM : 0)));
    const found = solveFix(sky, errors, only(6, faulty))?.residualsM[faulty] ?? 0;
    const fair = isClear(sky, [errors], faulty) && Math.abs(found - faultM) <= 0.15 * Math.abs(faultM);
    return fair ? { id, round, elevationsDeg: sky, errorsM: [errors], faulty, faultM } : null;
  }

  const cause: Cause = random() < 0.5 ? 'clock' : 'reflection';
  // Reflections only reach low satellites. Clock faults can hit any of them, so a low satellite proves nothing.
  const low = sky.flatMap((e, i) => (e <= 35 || e >= 145 ? [i] : []));
  if (!low.length) return null;
  const faulty = cause === 'reflection' || random() < 0.5 ? low[pickStep(random, 0, low.length - 1, 1)]! : pickStep(random, 0, 5, 1);
  const size = pickStep(random, 30, 60, 1);
  const sign = random() < 0.5 ? -1 : 1;
  const turns = 1 + random();
  const start = random() * 2 * Math.PI;
  const fault = (t: number) => (cause === 'clock' ? sign * size : size * (0.55 + 0.45 * Math.sin(start + (2 * Math.PI * turns * t) / EPOCHS)));
  const errorsM = Array.from({ length: EPOCHS }, (_, t) => sky.map((_, i) => round1(noise(random, 2, 4) + (i === faulty ? fault(t) : 0))));
  const seen = errorsM.map((e) => solveFix(sky, e, only(6, faulty))?.residualsM[faulty] ?? 0);
  const fair = isClear(sky, errorsM, faulty) && (cause === 'clock' ? spread(seen) < 5 : spread(seen) > 10);
  return fair ? { id, round, elevationsDeg: sky, errorsM, faulty, cause, faultM: cause === 'clock' ? sign * size : size } : null;
}

/** Turn a seed into a mission that meets every rule in the lab notes. */
export function timingMission(id: TimingMissionId, seed: string, round = 0): TimingMission {
  for (let attempt = 0; attempt < 2000; attempt++) {
    const m = drawTiming(id, round, randomFrom(`${seed}/timing/${id}/${round}/${attempt}`));
    if (m) return m;
  }
  throw new Error(`No solvable mission for seed ${seed}`);
}

const isSatellite = (m: TimingMission, v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < m.elevationsDeg.length;
export const MAX_ERROR_NS = 2000;

export function isValidTiming(m: TimingMission, a: TimingAnswer): boolean {
  if (m.id === 1) return isSatellite(m, a.satellite) && Number.isFinite(a.errorNs) && Math.abs(a.errorNs!) <= MAX_ERROR_NS;
  if (m.id === 3) return isSatellite(m, a.satellite) && (a.cause === 'clock' || a.cause === 'reflection');
  return Array.isArray(a.chosen) && a.chosen.length === 4 && new Set(a.chosen).size === 4 && a.chosen.every((i) => isSatellite(m, i));
}

export const ERROR_TOLERANCE = 0.25;
export const PDOP_TOLERANCE = 0.15;

export interface TimingResult {
  passed: boolean;
  satelliteOk?: boolean;
  errorOk?: boolean;
  causeOk?: boolean;
  pdop?: number;
}

export function gradeTiming(m: TimingMission, a: TimingAnswer): TimingResult {
  if (!isValidTiming(m, a)) return { passed: false };
  if (m.id === 2) {
    const value = pdop(a.chosen!.map((i) => m.elevationsDeg[i]!));
    return { passed: value <= m.bestPdop! * (1 + PDOP_TOLERANCE) + 1e-9, pdop: value };
  }
  const satelliteOk = a.satellite === m.faulty;
  if (m.id === 3) return { passed: satelliteOk && a.cause === m.cause, satelliteOk, causeOk: a.cause === m.cause };
  const trueNs = nanosecondsOf(m.faultM!);
  const errorOk = Math.abs(a.errorNs! - trueNs) <= ERROR_TOLERANCE * Math.abs(trueNs);
  return { passed: satelliteOk && errorOk, satelliteOk, errorOk };
}

/** A known answer, found the way a student would. Never show it to students. */
export function solveTimingMission(m: TimingMission): TimingAnswer {
  const { round, elevationsDeg: sky } = m;
  if (m.id === 2) return { round, chosen: choicesOfFour(8).reduce((a, b) => (pdop(b.map((i) => sky[i]!)) < pdop(a.map((i) => sky[i]!)) ? b : a)) };
  const totals = sky.map((_, i) => totalWithout(sky, m.errorsM, i));
  const satellite = totals.indexOf(Math.min(...totals));
  if (m.id === 1) return { round, satellite, errorNs: Math.round(nanosecondsOf(solveFix(sky, m.errorsM[0]!, only(6, satellite))!.residualsM[satellite]!)) };
  const seen = m.errorsM.map((e) => solveFix(sky, e, only(6, satellite))!.residualsM[satellite]!);
  return { round, satellite, cause: spread(seen) > 7.5 ? 'reflection' : 'clock' };
}

