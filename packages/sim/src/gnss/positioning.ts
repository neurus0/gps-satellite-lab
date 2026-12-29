import { noise, pickStep, randomFrom } from '../random.ts';

/** Lab 2: a flat 100 × 100 km map with fixed beacons and perfect clocks. Rules come from docs/labs/lab-2-positioning.md. */
export const LIGHT_SPEED_M_S = 299_792_458;
export const MAP_KM = 100;
/** How far a signal travels in this time. */
export const rangeKmOf = (delayUs: number) => (delayUs * LIGHT_SPEED_M_S) / 1e9;

export interface Point {
  xKm: number;
  yKm: number;
}
export interface Beacon extends Point {
  name: string;
}
export const distanceKm = (a: Point, b: Point) => Math.hypot(a.xKm - b.xKm, a.yKm - b.yKm);

export type PositionMissionId = 1 | 2 | 3 | 4;
export const POSITION_MISSION_IDS: PositionMissionId[] = [1, 2, 3, 4];
export const CORE_POSITION_MISSIONS: PositionMissionId[] = [1, 2, 3];

export interface PositionMission {
  id: PositionMissionId;
  /** Goes up each time the student asks for new numbers. */
  round: number;
  beacons: Beacon[];
  rangesKm: number[];
  /** Mission 2 gives times, and the student works out the ranges. */
  delaysUs?: number[];
  /** Hidden until a pass or a reveal, like everything below. */
  truth: Point;
  /** Least-squares estimate. In Mission 4 it leaves out the faulty beacon. */
  best: Point;
  faulty?: number;
}

export interface PositionAnswer extends Point {
  round: number;
  /** Index of the beacon the student calls faulty. Mission 4 only. */
  faulty?: number;
}

/** Measured minus calculated, for a receiver at this point. */
export const rangeResiduals = (beacons: Point[], rangesKm: number[], at: Point) => beacons.map((b, i) => rangesKm[i]! - distanceKm(b, at));
const sumSquares = (values: number[]) => values.reduce((s, v) => s + v * v, 0);

export interface PositionFix extends Point {
  /** Root of the summed squared residuals, km. */
  misfitKm: number;
}

/** The point with the smallest squared residuals: a coarse search, then damped steps so it can't run away. */
export function solvePosition(beacons: Point[], rangesKm: number[]): PositionFix {
  const cost = (p: Point) => sumSquares(rangeResiduals(beacons, rangesKm, p));
  let p: Point = { xKm: 0, yKm: 0 };
  let c = Infinity;
  for (let xKm = -20; xKm <= MAP_KM + 20; xKm += 2.5)
    for (let yKm = -20; yKm <= MAP_KM + 20; yKm += 2.5) {
      const here = cost({ xKm, yKm });
      if (here < c) [p, c] = [{ xKm, yKm }, here];
    }
  let damping = 1e-3;
  for (let i = 0; i < 100; i++) {
    let [a, b, d, gx, gy] = [0, 0, 0, 0, 0];
    beacons.forEach((q, k) => {
      const far = Math.max(1e-9, distanceKm(p, q));
      const [ux, uy, r] = [(p.xKm - q.xKm) / far, (p.yKm - q.yKm) / far, rangesKm[k]! - far];
      a += ux * ux;
      b += ux * uy;
      d += uy * uy;
      gx += ux * r;
      gy += uy * r;
    });
    const [a2, d2] = [a + damping, d + damping];
    const det = a2 * d2 - b * b;
    const step = { x: (d2 * gx - b * gy) / det, y: (a2 * gy - b * gx) / det };
    const next = { xKm: p.xKm + step.x, yKm: p.yKm + step.y };
    const better = cost(next);
    if (better <= c) {
      [p, c] = [next, better];
      damping /= 5;
      if (Math.hypot(step.x, step.y) < 1e-9) break;
    } else {
      damping *= 10;
      if (damping > 1e9) break;
    }
  }
  return { ...p, misfitKm: Math.sqrt(c) };
}

/** Horizontal dilution of precision: how much the beacons' layout magnifies range error at this point. */
export function hdop(beacons: Point[], at: Point): number {
  let [a, b, d] = [0, 0, 0];
  for (const q of beacons) {
    const far = distanceKm(at, q);
    const [ux, uy] = [(at.xKm - q.xKm) / far, (at.yKm - q.yKm) / far];
    a += ux * ux;
    b += ux * uy;
    d += uy * uy;
  }
  const det = a * d - b * b;
  return det < 1e-12 ? Infinity : Math.sqrt((a + d) / det);
}

export const without = <T>(list: readonly T[], skip: number): T[] => list.filter((_, i) => i !== skip);

const round2 = (v: number) => Math.round(v * 100) / 100;
const COUNT: Record<PositionMissionId, number> = { 1: 3, 2: 3, 3: 4, 4: 5 };
const MAX_HDOP = 1.6;
export const LIAR_ERROR_KM = 12;

/**
 * How far three beacons are from being in a line, km. Beacons in a line can't tell a place from its
 * mirror image across that line, and a low HDOP alone doesn't rule this out.
 */
export function triangleHeightKm(a: Point, b: Point, c: Point): number {
  const doubleArea = Math.abs((b.xKm - a.xKm) * (c.yKm - a.yKm) - (c.xKm - a.xKm) * (b.yKm - a.yKm));
  return doubleArea / Math.max(distanceKm(a, b), distanceKm(b, c), distanceKm(a, c));
}
const MIN_HEIGHT_KM = 20;
const isWide = (group: Point[]) => group.some((a, i) => group.some((b, j) => j > i && group.some((c, k) => k > j && triangleHeightKm(a, b, c) >= MIN_HEIGHT_KM)));

function drawLayout(id: PositionMissionId, random: () => number): { beacons: Beacon[]; truth: Point } | null {
  const truth = { xKm: pickStep(random, 200, 800, 1) / 10, yKm: pickStep(random, 200, 800, 1) / 10 };
  const beacons: Beacon[] = [];
  for (let i = 0; i < COUNT[id]; i++) {
    const b = { name: 'ABCDE'[i]!, xKm: pickStep(random, 5, 95, 1), yKm: pickStep(random, 5, 95, 1) };
    if (distanceKm(b, truth) < 15 || beacons.some((o) => distanceKm(o, b) < 25)) return null;
    beacons.push(b);
  }
  const groups = COUNT[id] === 3 ? [beacons] : beacons.map((_, i) => without(beacons, i));
  return groups.every((g) => hdop(g, truth) < MAX_HDOP && isWide(g)) ? { beacons, truth } : null;
}

function drawMission(id: PositionMissionId, round: number, random: () => number): PositionMission | null {
  const layout = drawLayout(id, random);
  if (!layout) return null;
  const { beacons, truth } = layout;
  const exact = beacons.map((b) => distanceKm(b, truth));
  if (id === 1) {
    const rangesKm = exact.map(round2);
    return { id, round, beacons, truth, rangesKm, best: solvePosition(beacons, rangesKm) };
  }
  if (id === 2) {
    const delaysUs = exact.map((d) => round2(d / rangeKmOf(1)));
    const rangesKm = delaysUs.map(rangeKmOf);
    return { id, round, beacons, truth, delaysUs, rangesKm, best: solvePosition(beacons, rangesKm) };
  }
  if (id === 3) {
    const rangesKm = exact.map((d) => round2(d + noise(random, 1.5, 3)));
    return { id, round, beacons, truth, rangesKm, best: solvePosition(beacons, rangesKm) };
  }
  const faulty = pickStep(random, 0, 4, 1);
  const rangesKm = exact.map((d, i) => round2(d + noise(random, 0.5, 1) + (i === faulty ? LIAR_ERROR_KM : 0)));
  const fits = beacons.map((_, i) => solvePosition(without(beacons, i), without(rangesKm, i)));
  const clear = fits.every((f, i) => i === faulty || f.misfitKm >= 3 * fits[faulty]!.misfitKm);
  return clear ? { id, round, beacons, truth, rangesKm, faulty, best: fits[faulty]! } : null;
}

/** Turn a seed into a mission that meets every rule in the lab notes. */
export function positionMission(id: PositionMissionId, seed: string, round = 0): PositionMission {
  for (let attempt = 0; attempt < 20_000; attempt++) {
    const m = drawMission(id, round, randomFrom(`${seed}/positioning/${id}/${round}/${attempt}`));
    if (m) return m;
  }
  throw new Error(`No solvable mission for seed ${seed}`);
}

export const POSITION_TOLERANCE_KM: Record<PositionMissionId, number> = { 1: 1, 2: 1, 3: 1.5, 4: 2 };
const onGrid = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= MAP_KM && Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;

/** Could the lab's controls have made this answer? */
export const isValidPosition = (m: PositionMission, a: PositionAnswer) =>
  onGrid(a.xKm) && onGrid(a.yKm) && (m.id === 4 ? Number.isInteger(a.faulty) && a.faulty! >= 0 && a.faulty! < m.beacons.length : a.faulty === undefined);

export interface PositionResult {
  passed: boolean;
  /** The only feedback shown after a failure. */
  residualsKm: number[];
}

export function gradePosition(m: PositionMission, a: PositionAnswer): PositionResult {
  const aim = m.id <= 2 ? m.truth : m.best;
  const near = distanceKm(a, aim) <= POSITION_TOLERANCE_KM[m.id] + 1e-9;
  return { passed: isValidPosition(m, a) && near && (m.id !== 4 || a.faulty === m.faulty), residualsKm: rangeResiduals(m.beacons, m.rangesKm, a) };
}

/** A known answer. Used only to prove a mission can be solved. Never show it to students. */
export function solvePositionMission(m: PositionMission): PositionAnswer {
  const snap = (v: number) => Math.round(v * 10) / 10;
  return { round: m.round, xKm: snap(m.best.xKm), yKm: snap(m.best.yKm), ...(m.id === 4 ? { faulty: m.faulty! } : {}) };
}
