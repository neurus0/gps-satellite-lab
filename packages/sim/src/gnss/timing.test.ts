import { describe, expect, it } from 'vitest';
import { choicesOfFour, gradeTiming, metresOf, nanosecondsOf, pdop, slantDelayM, solveFix, solveTimingMission, TIMING_MISSION_IDS, timingMission } from './timing.ts';

const SKY = [20, 50, 75, 100, 130, 160];
const seeds = Array.from({ length: 1000 }, (_, i) => `student-${i}`);

describe('reference cases', () => {
  it('turns time into range error', () => {
    expect(metresOf(1)).toBeCloseTo(0.2998, 4);
    expect(metresOf(100)).toBeCloseTo(29.98, 2);
    expect(metresOf(1e6)).toBeCloseTo(299_792.458, 3);
    expect(nanosecondsOf(metresOf(212))).toBeCloseTo(212, 9);
  });
  it('a receiver clock error is absorbed completely', () => {
    const f = solveFix(SKY, SKY.map(() => metresOf(1e6)))!;
    expect(Math.hypot(f.xM, f.yM)).toBeLessThan(1e-6);
    expect(f.clockM).toBeCloseTo(299_792.458, 3);
    expect(f.totalM).toBeLessThan(1e-6);
  });
  it('one satellite’s clock error moves the position', () => {
    const f = solveFix(SKY, SKY.map((e) => (e === 50 ? metresOf(100) : 0)))!;
    [f.xM, f.yM, f.clockM, Math.hypot(f.xM, f.yM)].forEach((v, i) => expect(v).toBeCloseTo([-6.97, -4.82, 1.55, 8.48][i]!, 2));
  });
  it('atmospheric delay goes into height', () => {
    const f = solveFix(SKY, SKY.map((e) => slantDelayM(5, e)))!;
    [f.xM, f.yM, f.clockM].forEach((v, i) => expect(v).toBeCloseTo([-0.01, 15.58, 19.58][i]!, 1));
  });
  it('spread-out satellites give a lower PDOP', () => {
    expect(pdop([20, 60, 120, 160])).toBeCloseTo(2.02, 2);
    expect(pdop([70, 80, 95, 105])).toBeCloseTo(26.6, 1);
    expect(pdop([20, 60])).toBe(Infinity);
  });
  it('three satellites leave nothing to check', () => expect(solveFix(SKY, [5, 90, 3, 2, 1, 0], [true, true, true, false, false, false])!.totalM).toBeLessThan(1e-6));
});

describe.each(TIMING_MISSION_IDS)('mission %i', (id) => {
  const all = seeds.map((s) => timingMission(id, s));
  it('is solvable for 1,000 seeds by the method students are taught', () => {
    for (const m of all) {
      expect(gradeTiming(m, solveTimingMission(m)).passed, JSON.stringify([m.elevationsDeg, m.faulty, m.cause])).toBe(true);
      m.elevationsDeg.slice(1).forEach((e, i) => expect(e - m.elevationsDeg[i]!).toBeGreaterThanOrEqual(12));
    }
  });
  it('gives a new problem each round, and the same one for the same seed', () => {
    expect(timingMission(id, 'student-7')).toEqual(all[7]);
    expect(timingMission(id, 'student-7', 1)).not.toEqual({ ...all[7], round: 1 });
  });
});

it('mission 1: the largest residual is often not the faulty satellite', () => {
  const right = seeds.filter((s) => {
    const m = timingMission(1, s);
    const r = solveFix(m.elevationsDeg, m.errorsM[0]!)!.residualsM.map(Math.abs);
    return r.indexOf(Math.max(...r)) === m.faulty;
  }).length;
  expect(right / 1000).toBeLessThan(0.85);
});

it('mission 2: about one choice in ten passes', () => {
  const four = choicesOfFour(8);
  const share = seeds.map((s) => {
    const m = timingMission(2, s);
    return four.filter((chosen) => gradeTiming(m, { round: 0, chosen }).passed).length / four.length;
  });
  const mean = share.reduce((a, b) => a + b) / share.length;
  expect(mean).toBeGreaterThan(0.04);
  expect(mean).toBeLessThan(0.2);
});

describe('mission 3', () => {
  const all = seeds.map((s) => timingMission(3, s));
  it('has both causes, and a low satellite does not give the cause away', () => {
    const clock = all.filter((m) => m.cause === 'clock');
    expect(clock.length).toBeGreaterThan(300);
    expect(clock.length).toBeLessThan(700);
    const low = clock.filter((m) => m.elevationsDeg[m.faulty!]! <= 35 || m.elevationsDeg[m.faulty!]! >= 145).length;
    expect(low / clock.length).toBeGreaterThan(0.4);
  });
  it('a reflected path is always longer', () => {
    for (const m of all) if (m.cause === 'reflection') expect(m.faultM).toBeGreaterThan(0);
  });
});

it('refuses answers the controls cannot make', () => {
  const one = timingMission(1, 'x');
  const good = solveTimingMission(one);
  for (const bad of [{ satellite: 9 }, { satellite: undefined }, { errorNs: NaN }, { errorNs: -good.errorNs! }, { satellite: (one.faulty! + 1) % 6 }]) expect(gradeTiming(one, { ...good, ...bad }).passed).toBe(false);
  const two = timingMission(2, 'x');
  for (const chosen of [[0, 1, 2], [0, 0, 1, 2], [0, 1, 2, 9]]) expect(gradeTiming(two, { round: 0, chosen }).passed).toBe(false);
});
