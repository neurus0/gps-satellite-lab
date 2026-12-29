import { describe, expect, it } from 'vitest';
import { randomFrom } from '../random.ts';
import { EARTH_RADIUS_KM as R, GEO_RADIUS_KM, MU_EARTH, SIDEREAL_DAY_S } from './constants.ts';
import {
  areaSwept, circularSpeed, escapeSpeed, flightEnd, orbitFrom, orbitFromShape, orbitalPeriod, outcomeOf, pathOf, semiMajorForPeriod, speedOnOrbit, stateAt,
  sweepOf, type Release,
} from './orbit.ts';
import { footprintAngle, tiltedPoint, visibleShare } from './coverage.ts';

/** Independent check: fourth-order Runge–Kutta on Newton's law, sharing no formula with the engine. */
function integrate({ altitudeKm, speedKmS, angleDeg }: Release, timeS: number, stopAtGround = false) {
  const a = (angleDeg * Math.PI) / 180;
  let s = [0, R + altitudeKm, speedKmS * Math.cos(a), speedKmS * Math.sin(a)] as number[];
  const rate = ([x, y, vx, vy]: number[]) => {
    const c = -MU_EARTH / Math.hypot(x!, y!) ** 3;
    return [vx!, vy!, c * x!, c * y!];
  };
  const add = (p: number[], q: number[], k: number) => p.map((v, i) => v + q[i]! * k);
  const n = Math.ceil(timeS / 0.5);
  const h = timeS / n;
  for (let i = 0; i < n; i++) {
    const k1 = rate(s), k2 = rate(add(s, k1, h / 2)), k3 = rate(add(s, k2, h / 2)), k4 = rate(add(s, k3, h));
    s = s.map((v, j) => v + (h / 6) * (k1[j]! + 2 * k2[j]! + 2 * k3[j]! + k4[j]!));
    if (stopAtGround && Math.hypot(s[0]!, s[1]!) <= R) return { s, t: (i + 1) * h };
  }
  return { s, t: timeS };
}

describe('reference cases from docs/labs/lab-1-orbits.md', () => {
  it('circular orbit at 400 km', () => {
    expect(circularSpeed(R + 400)).toBeCloseTo(7.673, 3);
    expect(orbitalPeriod(R + 400) / 60).toBeCloseTo(92.41, 2);
    expect(escapeSpeed(R + 400)).toBeCloseTo(10.851, 3);
  });
  it('400 by 5000 km ellipse', () => {
    expect(speedOnOrbit(R + 400, R + 2700)).toBeCloseTo(8.59, 3);
    const o = orbitFrom({ altitudeKm: 400, speedKmS: speedOnOrbit(R + 400, R + 2700), angleDeg: 0 });
    expect(o.perigeeKm).toBeCloseTo(400, 6);
    expect(o.apogeeKm).toBeCloseTo(5000, 6);
    expect(o.eccentricity).toBeCloseTo(0.2536, 4);
    expect(o.periodS! / 60).toBeCloseTo(143.3, 2);
  });
  it('one sidereal day is the geostationary orbit', () => {
    expect(semiMajorForPeriod(SIDEREAL_DAY_S)).toBeCloseTo(42164.17, 2);
    expect(Math.abs(orbitalPeriod(GEO_RADIUS_KM) - SIDEREAL_DAY_S)).toBeLessThan(1);
  });
});

describe('outcomes', () => {
  const of = (altitudeKm: number, speedKmS: number, angleDeg = 0) => outcomeOf(orbitFrom({ altitudeKm, speedKmS, angleDeg }));
  it('names each kind', () => {
    expect(of(400, 6.5)).toBe('collision');
    expect(of(400, 7.67)).toBe('circular');
    expect(of(400, 8.59)).toBe('elliptical');
    expect(of(400, 10.84)).toBe('elliptical');
    expect(of(400, 10.86)).toBe('escape');
    expect(of(400, 7.6)).toBe('unsafe');
  });
  it('escape speed aimed at the ground is still a crash', () => {
    expect(of(200, 11.5, -20)).toBe('collision');
    expect(of(200, 11.5, 20)).toBe('escape');
  });
  it('a release exactly at the safe limit counts as safe', () => {
    expect(of(200, circularSpeed(R + 200))).toBe('circular');
  });
});

describe('motion', () => {
  const random = randomFrom('motion');
  const releases: Release[] = Array.from({ length: 40 }, () => ({
    altitudeKm: 200 + random() * 2800,
    speedKmS: 5 + random() * 7,
    angleDeg: -20 + random() * 40,
  }));
  releases.push({ altitudeKm: 400, speedKmS: escapeSpeed(R + 400), angleDeg: 5 }); // parabola

  it('matches direct integration of Newton’s law to 10 m', () => {
    for (const release of releases) {
      const orbit = orbitFrom(release);
      const timeS = Math.min(4000, flightEnd(orbit, 200_000).timeS * 0.9);
      const { s } = integrate(release, timeS);
      const e = stateAt(orbit, timeS);
      expect(Math.hypot(e.xKm - s[0]!, e.yKm - s[1]!), JSON.stringify(release)).toBeLessThan(0.01);
      expect(Math.hypot(e.vxKmS - s[2]!, e.vyKmS - s[3]!)).toBeLessThan(1e-5);
    }
  });
  it('keeps energy and angular momentum constant', () => {
    for (const release of releases) {
      const orbit = orbitFrom(release);
      const end = flightEnd(orbit, 300_000).timeS;
      for (let i = 0; i <= 20; i++) {
        const s = stateAt(orbit, (end * i) / 20);
        expect(Math.abs(s.speedKmS ** 2 / 2 - MU_EARTH / s.radiusKm - orbit.energy)).toBeLessThan(1e-7);
        expect(Math.abs(s.yKm * s.vxKmS - s.xKm * s.vyKmS - orbit.angularMomentum) / orbit.angularMomentum).toBeLessThan(1e-9);
      }
    }
  });
  it('returns to the start after one period', () => {
    const orbit = orbitFrom({ altitudeKm: 700, speedKmS: 8.8, angleDeg: 4 });
    const s = stateAt(orbit, orbit.periodS! * (1 - 1e-12));
    expect(Math.hypot(s.xKm, s.yKm - orbit.radiusKm)).toBeLessThan(1e-3);
  });
  it('hits the ground when integration says it does', () => {
    const crashes = [...releases, { altitudeKm: 200, speedKmS: 11.5, angleDeg: -20 }].filter((r) => outcomeOf(orbitFrom(r)) === 'collision');
    expect(crashes.length).toBeGreaterThan(8);
    for (const release of crashes) {
      const end = flightEnd(orbitFrom(release), 1e6);
      expect(end.kind).toBe('impact');
      if (end.timeS > 20_000) continue; // very long arcs are covered by the energy test
      const { t } = integrate(release, end.timeS + 60, true);
      expect(Math.abs(t - end.timeS)).toBeLessThan(1);
    }
  });
  it('draws the path the satellite follows', () => {
    for (const release of releases) {
      const orbit = orbitFrom(release);
      const end = flightEnd(orbit, 60_000);
      const path = pathOf(orbit, end, 4000);
      const s = stateAt(orbit, end.timeS * 0.6);
      const near = path.reduce((best, p) => Math.min(best, Math.hypot(p.xKm - s.xKm, p.yKm - s.yKm)), Infinity);
      expect(near, JSON.stringify(release)).toBeLessThan(60);
      const last = path.at(-1)!;
      const final = stateAt(orbit, end.timeS * (1 - 1e-12));
      expect(Math.hypot(last.xKm - final.xKm, last.yKm - final.yKm)).toBeLessThan(0.1);
    }
  });
});

it('Kepler 2: areas measured from positions are equal for equal times', () => {
  const orbit = orbitFromShape(20_000, 0.6);
  const step = orbit.periodS! / 8;
  for (let k = 0; k < 8; k++) {
    let area = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const p = stateAt(orbit, step * (k + i / n));
      const q = stateAt(orbit, step * (k + (i + 1) / n));
      area += Math.abs(p.xKm * q.yKm - q.xKm * p.yKm) / 2;
    }
    expect(area / areaSwept(orbit, step)).toBeCloseTo(1, 5);
  }
});

it('sweep runs clockwise from the release point', () => {
  expect(sweepOf({ xKm: 1, yKm: 0 })).toBeCloseTo(Math.PI / 2);
  expect(sweepOf({ xKm: -1, yKm: 0 })).toBeCloseTo((3 * Math.PI) / 2);
});

it('coverage', () => {
  expect((footprintAngle(35786) * 180) / Math.PI).toBeCloseTo(81.3, 1);
  expect(visibleShare(35786)).toBeCloseTo(0.424, 3);
  expect(visibleShare(550)).toBeCloseTo(550 / (2 * (6378 + 550)), 10);
  for (const p of [0, 1, 2.5, 4]) expect(Math.hypot(...tiltedPoint(p, 55))).toBeCloseTo(1, 12);
});
