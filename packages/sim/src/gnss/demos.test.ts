import { describe, expect, it } from 'vitest';
import { noise, randomFrom } from '../random.ts';
import { bounceHeightM, extraPathM, GPS_L1_WAVELENGTH_M, mixedErrorM, mixedLimitsM } from './multipath.ts';
import { balanceRadiusKm, clockRates, rangeErrorKm } from './relativity.ts';
import { inView, skyGeometry, type SkySatellite } from './sky.ts';

const S = (azimuthDeg: number, elevationDeg: number): SkySatellite => ({ azimuthDeg, elevationDeg });

describe('D13 geometry', () => {
  // One overhead and three evenly round the horizon: a known best case for four.
  const best = [S(0, 90), S(0, 0), S(120, 0), S(240, 0)];
  it('matches the hand calculation for one overhead and three on the horizon', () => {
    const g = skyGeometry(best)!;
    expect(g.hdop).toBeCloseTo(Math.sqrt(4 / 3), 6);
    expect(g.vdop).toBeCloseTo(Math.sqrt(4 / 3), 6);
    expect(g.pdop).toBeCloseTo(Math.sqrt(8 / 3), 6);
  });
  it('a shared error goes to the clock, and a position error is recovered', () => {
    const g = skyGeometry(best)!;
    const f = g.fix([50, 50, 50, 50]);
    expect(Math.hypot(f.eastM, f.northM, f.upM)).toBeLessThan(1e-9);
    expect(g.fix([-7, 0, 0, 0].map((v) => v)).upM).toBeCloseTo(7, 6);
  });
  it('bunched satellites are worse, and noise scatters by σ × DOP', () => {
    const g = skyGeometry([S(40, 50), S(60, 60), S(80, 50), S(60, 40)]);
    expect(g === null || g.pdop > 10).toBe(true);
    const sky = [S(10, 70), S(80, 30), S(160, 45), S(230, 25), S(310, 50)];
    const [w, random] = [skyGeometry(sky)!, randomFrom('scatter')];
    const n = 20_000;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const f = w.fix(sky.map(() => noise(random, 1, 6)));
      sum += f.eastM ** 2 + f.northM ** 2;
    }
    expect(Math.sqrt(sum / n) / w.hdop).toBeCloseTo(1, 1);
  });
  it('needs four satellites', () => expect(skyGeometry(best.slice(1))).toBeNull());
  it('hills and streets hide satellites', () => {
    expect([inView(S(90, 20), 25), inView(S(90, 30), 25)]).toEqual([false, true]);
    expect([inView(S(90, 50), 0, 2), inView(S(90, 70), 0, 2), inView(S(0, 10), 0, 2)]).toEqual([false, true, true]);
  });
});

describe('D14 multipath', () => {
  it('extra path agrees with the drawn geometry', () => {
    for (const [wall, e] of [[20, 30], [35, 60], [5, 10]] as const) {
      // Along the ray towards the satellite, measured from a far-away wavefront.
      const a = (e * Math.PI) / 180;
      const toward = [-Math.cos(a), Math.sin(a)];
      const h = bounceHeightM(wall, e);
      const bounce = Math.hypot(wall, h) - (wall * toward[0]! + h * toward[1]!);
      expect(extraPathM(wall, e)).toBeCloseTo(bounce, 9);
    }
  });
  it('GPS L1 is about 19 cm long', () => expect(GPS_L1_WAVELENGTH_M).toBeCloseTo(0.1903, 4));
  it('a mixed signal can err either way, within its limits', () => {
    const [low, high] = mixedLimitsM(30, 0.5);
    expect([low, high]).toEqual([-30, 10]);
    const errors = Array.from({ length: 2000 }, (_, i) => mixedErrorM(30 + i * 1e-4, 0.5));
    expect(Math.min(...errors)).toBeLessThan(-29);
    expect(Math.max(...errors)).toBeGreaterThan(9.9);
    for (const e of errors) expect(e >= low * 1.01 && e <= high * 1.01).toBe(true);
  });
});

describe('D15 relativity', () => {
  it('GPS clocks gain about 45, lose about 7, net about 38 µs a day', () => {
    const r = clockRates(26_560, 6371);
    expect(r.gravityUs).toBeCloseTo(45.7, 1);
    expect(r.speedUs).toBeCloseTo(-7.2, 1);
    expect(r.netUs).toBeCloseTo(38.5, 1);
    expect(rangeErrorKm(r.netUs)).toBeCloseTo(11.5, 1);
  });
  it('low satellites lose time, and the effects cancel at 1.5 Earth radii', () => {
    expect(clockRates(6371 + 400, 6371).netUs).toBeCloseTo(-24.7, 0);
    expect(clockRates(balanceRadiusKm(6371), 6371).netUs).toBeCloseTo(0, 9);
  });
});
