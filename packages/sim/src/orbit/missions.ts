import { pickStep, randomFrom } from '../random.ts';
import { EARTH_RADIUS_KM, SAFE_PERIGEE_KM } from './constants.ts';
import { circularSpeed, orbitFrom, outcomeOf, semiMajorForPeriod, speedOnOrbit, type Orbit, type OutcomeKind, type Release } from './orbit.ts';

/** Lab 1 missions. Rules and tolerances come from docs/labs/lab-1-orbits.md. */
export type OrbitMissionId = 1 | 2 | 3 | 4 | 5;
export const ORBIT_MISSION_IDS: OrbitMissionId[] = [1, 2, 3, 4, 5];
export const CORE_ORBIT_MISSIONS: OrbitMissionId[] = [1, 2, 3];

export type Quantity = 'perigee' | 'apogee' | 'meanAltitude' | 'eccentricity' | 'period' | 'speed';

export interface Requirement {
  quantity: Quantity;
  min?: number;
  max?: number;
}

export interface OrbitMission {
  id: OrbitMissionId;
  fixedAltitudeKm?: number;
  targetAltitudeKm?: number;
  perigeeKm?: number;
  apogeeKm?: number;
  periodMin?: number;
  maxSpeedKmS?: number;
}

export const RELEASE_RANGES = {
  altitudeKm: { min: 200, max: 3000, step: 10, decimals: 0 },
  speedKmS: { min: 5, max: 12, step: 0.01, decimals: 2 },
  angleDeg: { min: -20, max: 20, step: 0.1, decimals: 1 },
} as const;

/** Falls back to Earth, and its altitude is not the answer to Missions 1–3. */
export const START_RELEASE: Release = { altitudeKm: 1500, speedKmS: 6.5, angleDeg: 0 };

const snapTo = (value: number, { step, decimals }: { step: number; decimals: number }) => Number((Math.round(value / step) * step).toFixed(decimals));
const snapAltitude = (v: number) => snapTo(v, RELEASE_RANGES.altitudeKm);
const snapSpeed = (v: number) => snapTo(v, RELEASE_RANGES.speedKmS);

/** Could a student have set these controls? The server checks this before grading. */
export function isValidRelease(mission: OrbitMission, release: Release): boolean {
  const onControls = (Object.keys(RELEASE_RANGES) as (keyof Release)[]).every((key) => {
    const { min, max, step } = RELEASE_RANGES[key];
    const v = release[key];
    return Number.isFinite(v) && v >= min && v <= max && Math.abs(v / step - Math.round(v / step)) < 1e-6;
  });
  return onControls && (mission.fixedAltitudeKm === undefined || release.altitudeKm === mission.fixedAltitudeKm);
}

/** What the mission asks for. The first entries are the ones shown to the student. */
export function requirementsOf(m: OrbitMission): Requirement[] {
  const safe: Requirement = { quantity: 'perigee', min: SAFE_PERIGEE_KM };
  switch (m.id) {
    case 1:
      return [safe, { quantity: 'apogee', max: 2000 }];
    case 2:
      return [{ quantity: 'meanAltitude', min: m.targetAltitudeKm! - 50, max: m.targetAltitudeKm! + 50 }, { quantity: 'eccentricity', max: 0.01 }, safe];
    case 3:
      return [
        { quantity: 'perigee', min: m.perigeeKm! - 50, max: m.perigeeKm! + 50 },
        { quantity: 'apogee', min: m.apogeeKm! - 150, max: m.apogeeKm! + 150 },
      ];
    case 4:
      return [{ quantity: 'period', min: m.periodMin! - 1, max: m.periodMin! + 1 }, { quantity: 'eccentricity', max: 0.02 }, safe];
    case 5:
      return [{ quantity: 'period', min: m.periodMin! - 1, max: m.periodMin! + 1 }, { quantity: 'speed', max: m.maxSpeedKmS! }, safe];
  }
}

export interface Check extends Requirement {
  /** Null when the orbit has no such value, such as the apogee of an escape. */
  value: number | null;
  ok: boolean;
}

export interface OrbitResult {
  passed: boolean;
  outcome: OutcomeKind;
  checks: Check[];
  orbit: Orbit;
}

const valueOf = (o: Orbit, quantity: Quantity): number | null => {
  switch (quantity) {
    case 'perigee':
      return o.perigeeKm;
    case 'apogee':
      return o.apogeeKm;
    case 'meanAltitude':
      return o.semiMajorKm === null ? null : o.semiMajorKm - EARTH_RADIUS_KM;
    case 'eccentricity':
      return o.eccentricity;
    case 'period':
      return o.periodS === null ? null : o.periodS / 60;
    case 'speed':
      return o.release.speedKmS;
  }
};

/** Runs in the browser for instant feedback, and again on the server for the official result. */
export function gradeOrbit(mission: OrbitMission, release: Release): OrbitResult {
  const orbit = orbitFrom(release);
  const outcome = outcomeOf(orbit);
  const slack = 1e-6; // rounding only
  const checks = requirementsOf(mission).map((r): Check => {
    const value = valueOf(orbit, r.quantity);
    const ok = value !== null && value >= (r.min ?? -Infinity) - slack && value <= (r.max ?? Infinity) + slack;
    return { ...r, value, ok };
  });
  const safe = outcome === 'circular' || outcome === 'elliptical';
  return { passed: safe && isValidRelease(mission, release) && checks.every((c) => c.ok), outcome, checks, orbit };
}

/** A known answer. Used only to prove a mission can be solved. Never show it to students. */
export function solveOrbit(m: OrbitMission): Release {
  const level = (altitudeKm: number, speedKmS: number): Release => ({ altitudeKm, speedKmS: snapSpeed(speedKmS), angleDeg: 0 });
  switch (m.id) {
    case 1:
      return level(m.fixedAltitudeKm!, circularSpeed(EARTH_RADIUS_KM + m.fixedAltitudeKm!));
    case 2:
      return level(m.targetAltitudeKm!, circularSpeed(EARTH_RADIUS_KM + m.targetAltitudeKm!));
    case 3: {
      const a = EARTH_RADIUS_KM + (m.perigeeKm! + m.apogeeKm!) / 2;
      return level(m.perigeeKm!, speedOnOrbit(EARTH_RADIUS_KM + m.perigeeKm!, a));
    }
    case 4: {
      const altitude = snapAltitude(semiMajorForPeriod(m.periodMin! * 60) - EARTH_RADIUS_KM);
      return level(altitude, circularSpeed(EARTH_RADIUS_KM + altitude));
    }
    case 5: {
      const a = semiMajorForPeriod(m.periodMin! * 60);
      const altitude = snapAltitude(a * 1.07 - EARTH_RADIUS_KM);
      return level(altitude, speedOnOrbit(EARTH_RADIUS_KM + altitude, a));
    }
  }
}

function draw(id: OrbitMissionId, random: () => number): OrbitMission {
  switch (id) {
    case 1:
      return { id, fixedAltitudeKm: pickStep(random, 300, 600, 10) };
    case 2:
      return { id, targetAltitudeKm: pickStep(random, 500, 1200, 10) };
    case 3:
      return { id, perigeeKm: pickStep(random, 300, 500, 10), apogeeKm: pickStep(random, 2000, 8000, 100) };
    case 4:
      return { id, periodMin: pickStep(random, 100, 130, 1) };
    case 5: {
      const periodMin = pickStep(random, 100, 130, 1);
      const limit = 0.95 * circularSpeed(semiMajorForPeriod(periodMin * 60));
      return { id, periodMin, maxSpeedKmS: Math.floor(limit * 100) / 100 };
    }
  }
}

/** Turn a seed into a mission that is known to be solvable. Missions 4 and 5 share their period. */
export function orbitMission(id: OrbitMissionId, seed: string): OrbitMission {
  const partners: OrbitMissionId[] = id >= 4 ? [4, 5] : [id];
  for (let attempt = 0; attempt < 100; attempt++) {
    const key = `${seed}/orbits/${partners[0]}/${attempt}`;
    const drawn = partners.map((p) => draw(p, randomFrom(key)));
    const fair = drawn.every((m) => {
      const start = { ...START_RELEASE, altitudeKm: m.fixedAltitudeKm ?? START_RELEASE.altitudeKm };
      return gradeOrbit(m, solveOrbit(m)).passed && !gradeOrbit(m, start).passed;
    });
    if (fair) return drawn.find((m) => m.id === id)!;
  }
  throw new Error(`No solvable mission for seed ${seed}`);
}
