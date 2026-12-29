import { describe, expect, it } from 'vitest';
import { randomFrom } from '../random.ts';
import { distanceKm, gradePosition, hdop, POSITION_MISSION_IDS, positionMission, rangeKmOf, solvePosition, solvePositionMission, triangleHeightKm, without, type Point } from './positioning.ts';

const P = (xKm: number, yKm: number): Point => ({ xKm, yKm });
const seeds = Array.from({ length: 1000 }, (_, i) => `student-${i}`);

describe('reference cases', () => {
  it('turns time into distance', () => expect(rangeKmOf(100)).toBeCloseTo(29.979, 3));
  it.each([
    [[P(10, 10), P(90, 10), P(50, 90)], P(50, 40), [50, 50, 50]],
    [[P(0, 0), P(100, 0), P(0, 100)], P(30, 40), [50, 80.623, 67.082]],
  ])('distances and the way back', (beacons, at, expected) => {
    const ranges = beacons.map((b) => distanceKm(b, at));
    ranges.forEach((r, i) => expect(r).toBeCloseTo(expected[i]!, 3));
    expect(distanceKm(solvePosition(beacons, ranges), at)).toBeLessThan(0.001);
  });
});

describe.each(POSITION_MISSION_IDS)('mission %i', (id) => {
  const all = seeds.map((s) => positionMission(id, s));
  it('is solvable for 1,000 seeds and follows the layout rules', () => {
    for (const m of all) {
      expect(gradePosition(m, solvePositionMission(m)).passed, JSON.stringify(m)).toBe(true);
      m.beacons.forEach((b, i) => {
        expect(distanceKm(b, m.truth)).toBeGreaterThanOrEqual(15);
        m.beacons.slice(i + 1).forEach((o) => expect(distanceKm(b, o)).toBeGreaterThanOrEqual(25));
      });
      const groups = m.beacons.length === 3 ? [m.beacons] : m.beacons.map((_, i) => without(m.beacons, i));
      groups.forEach((g) => expect(hdop(g, m.truth)).toBeLessThan(1.6));
      expect(distanceKm(m.best, m.truth)).toBeLessThan(6); // never the mirror image
      if (id <= 2) expect(distanceKm(m.best, m.truth)).toBeLessThan(0.02); // only the rounding of what is shown
    }
  });
  it('changes with the student and the round, and repeats for the same ones', () => {
    expect(new Set(all.map((m) => JSON.stringify(m.truth))).size).toBeGreaterThan(900);
    expect(positionMission(id, 'student-7')).toEqual(all[7]);
    expect(positionMission(id, 'student-7', 1).truth).not.toEqual(all[7]!.truth);
  });
  it('resists random guessing', () => {
    const random = randomFrom(`guess-${id}`);
    let passes = 0;
    for (let i = 0; i < 20_000; i++) {
      const pick = () => Math.round(random() * 1000) / 10;
      if (gradePosition(all[i % 1000]!, { round: 0, xKm: pick(), yKm: pick(), ...(id === 4 ? { faulty: Math.floor(random() * 5) } : {}) }).passed) passes++;
    }
    expect(passes / 20_000).toBeLessThan(0.002);
  });
});

it('beacons in a line cannot tell a place from its mirror image', () => {
  const line = [P(10, 50), P(50, 50), P(90, 50)];
  expect(triangleHeightKm(line[0]!, line[1]!, line[2]!)).toBe(0);
  expect(line.map((b) => distanceKm(b, P(40, 30)))).toEqual(line.map((b) => distanceKm(b, P(40, 70))));
  expect(hdop(line, P(40, 30))).toBeLessThan(1.6); // which is why HDOP alone is not enough
});

it('mission 3 aims at the best estimate, which is often far from the truth', () => {
  const far = seeds.map((s) => positionMission(3, s)).filter((m) => distanceKm(m.best, m.truth) > 1.5).length;
  expect(far / 1000).toBeGreaterThan(0.2);
  expect(far / 1000).toBeLessThan(0.45);
});

it('refuses answers the controls cannot make, and a right place with the wrong beacon', () => {
  const m = positionMission(4, 'x');
  const good = solvePositionMission(m);
  for (const bad of [{ xKm: good.xKm + 0.05 }, { xKm: NaN }, { xKm: 101 }, { faulty: undefined }, { faulty: 7 }, { faulty: (m.faulty! + 1) % 5 }]) expect(gradePosition(m, { ...good, ...bad }).passed).toBe(false);
  expect(gradePosition(positionMission(1, 'x'), { ...solvePositionMission(positionMission(1, 'x')), faulty: 0 }).passed).toBe(false);
});
