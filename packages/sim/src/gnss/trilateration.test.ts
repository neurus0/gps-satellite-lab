import { expect, it } from 'vitest';
import { distanceKm } from './positioning.ts';
import { crossings, GPS_RADIUS_KM, kmOfMs, msOfKm, onCircle, scatterOf, solvePlane } from './trilateration.ts';

const SATS = [-55, 5, 40, 75].map((a) => onCircle(GPS_RADIUS_KM, a));
const PLACES = [-30, 0, 12, 35].map((a) => onCircle(6371, a));

it('light takes about 67 ms to come down from GPS height', () => {
  expect(msOfKm(20_189)).toBeCloseTo(67.34, 2);
  expect(kmOfMs(1)).toBeCloseTo(299.792, 3);
});
it('exact distances give the exact place', () => {
  for (const at of PLACES) {
    const d = SATS.map((s) => distanceKm(s, at));
    expect(distanceKm(solvePlane(SATS.slice(0, 3), d, false)!, at)).toBeLessThan(0.001);
    const two = crossings(SATS[0]!, d[0]!, SATS[1]!, d[1]!);
    expect(two).toHaveLength(2);
    expect(Math.min(...two.map((p) => distanceKm(p, at)))).toBeLessThan(0.001);
  }
});
it('a receiver clock error spoils the position until it is solved for', () => {
  for (const at of PLACES)
    for (const ms of [-10, -1, 1, 10]) {
      const d = SATS.map((s) => distanceKm(s, at) + kmOfMs(ms));
      expect(distanceKm(solvePlane(SATS.slice(0, 3), d, false)!, at)).toBeGreaterThan(20);
      for (const n of [3, 4]) {
        const f = solvePlane(SATS.slice(0, n), d, true)!;
        expect(distanceKm(f, at)).toBeLessThan(0.01);
        expect(f.clockKm).toBeCloseTo(kmOfMs(ms), 2);
      }
    }
});
it('needs one satellite per unknown', () => {
  expect(solvePlane(SATS.slice(0, 2), [1, 1], true)).toBeNull();
  expect(solvePlane(SATS.slice(0, 1), [1], false)).toBeNull();
});
it('separates bias from spread', () => {
  const s = scatterOf([{ x: 2, y: 1 }, { x: 4, y: 1 }]);
  expect([s.meanX, s.meanY, s.spreadKm]).toEqual([3, 1, 1]);
});
