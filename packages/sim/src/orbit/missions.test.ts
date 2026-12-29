import { describe, expect, it } from 'vitest';
import { randomFrom } from '../random.ts';
import { gradeOrbit, isValidRelease, orbitMission, ORBIT_MISSION_IDS, RELEASE_RANGES, solveOrbit, START_RELEASE, type OrbitMission } from './missions.ts';

const seeds = Array.from({ length: 1000 }, (_, i) => `student-${i}`);

describe.each(ORBIT_MISSION_IDS)('mission %i', (id) => {
  const missions = seeds.map((s) => orbitMission(id, s));
  it('is solvable for 1,000 seeds, and never by launching straight away', () => {
    for (const m of missions) {
      expect(gradeOrbit(m, solveOrbit(m)).passed, JSON.stringify(m)).toBe(true);
      expect(gradeOrbit(m, { ...START_RELEASE, altitudeKm: m.fixedAltitudeKm ?? 1500 }).outcome).toBe('collision');
    }
  });
  it('varies between students and repeats for the same seed', () => {
    expect(new Set(missions.map((m) => JSON.stringify(m))).size).toBeGreaterThan(id === 3 ? 500 : 25);
    expect(orbitMission(id, 'student-7')).toEqual(missions[7]);
  });
  it('resists random guessing', () => {
    const random = randomFrom(`guess-${id}`);
    const pick = (r: { min: number; max: number; step: number; decimals: number }) =>
      Number((r.min + Math.round((random() * (r.max - r.min)) / r.step) * r.step).toFixed(r.decimals));
    let passes = 0;
    const tries = 40_000;
    for (let i = 0; i < tries; i++) {
      const m = missions[i % 1000]!;
      const release = { altitudeKm: m.fixedAltitudeKm ?? pick(RELEASE_RANGES.altitudeKm), speedKmS: pick(RELEASE_RANGES.speedKmS), angleDeg: pick(RELEASE_RANGES.angleDeg) };
      expect(isValidRelease(m, release)).toBe(true);
      if (gradeOrbit(m, release).passed) passes++;
    }
    expect(passes / tries).toBeLessThan(id === 1 ? 0.02 : 0.002);
  });
});

describe('grading', () => {
  const m: OrbitMission = { id: 3, perigeeKm: 400, apogeeKm: 5000 };
  it('passes and fails the documented examples', () => {
    expect(gradeOrbit(m, { altitudeKm: 400, speedKmS: 8.59, angleDeg: 0 }).passed).toBe(true);
    const low = gradeOrbit(m, { altitudeKm: 400, speedKmS: 8.2, angleDeg: 0 });
    expect(low.passed).toBe(false);
    expect(low.checks.map((c) => c.ok)).toEqual([true, false]);
    expect(low.checks[1]!.value).toBeCloseTo(2644.9, 1);
  });
  it('an escape has no apogee and cannot pass', () => {
    const r = gradeOrbit(m, { altitudeKm: 400, speedKmS: 11.5, angleDeg: 0 });
    expect([r.outcome, r.passed, r.checks[1]!.value]).toEqual(['escape', false, null]);
  });
  it('rejects settings the controls cannot produce', () => {
    const good = { altitudeKm: 400, speedKmS: 8.59, angleDeg: 0 };
    for (const bad of [{ altitudeKm: 405 }, { speedKmS: 8.591 }, { angleDeg: 0.05 }, { altitudeKm: 100 }, { speedKmS: NaN }]) {
      expect(isValidRelease(m, { ...good, ...bad })).toBe(false);
      expect(gradeOrbit(m, { ...good, ...bad }).passed).toBe(false);
    }
    expect(isValidRelease({ id: 1, fixedAltitudeKm: 420 }, good)).toBe(false);
  });
  it('missions 4 and 5 share a period', () => {
    for (const s of seeds.slice(0, 50)) expect(orbitMission(5, s).periodMin).toBe(orbitMission(4, s).periodMin);
  });
});
