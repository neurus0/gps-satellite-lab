import {
  EARTH_RADIUS_KM, requirementsOf, SAFE_PERIGEE_KM, type Check, type Orbit, type OrbitMission, type OrbitMissionId, type OrbitResult, type OutcomeKind, type Quantity,
  type Requirement,
} from '@lab/sim';
import { format } from '../../components/numeric';

/** Mission wording from docs/labs/lab-1-orbits.md. */
export const MISSION_TEXT: Record<OrbitMissionId, { name: string; brief: string; hints: [string, string, string] }> = {
  1: {
    name: 'Stay up',
    brief: 'The satellite is released at a fixed altitude. Choose a speed that keeps it in orbit without falling back.',
    hints: [
      'An orbit is falling while moving sideways fast enough to keep missing Earth.',
      'Circular speed is v = √(μ/r), and r is measured from Earth’s centre.',
      'Keep the angle at 0° and work out v for your altitude. Did you add 6371 km?',
    ],
  },
  2: {
    name: 'Circularise',
    brief: 'Put the satellite into a circular orbit at the target altitude.',
    hints: [
      'In a circular orbit, height and speed never change.',
      'v = √(μ/r). Any angle other than 0° makes the orbit an ellipse.',
      'Set altitude to the target first, then compute v to two decimals.',
    ],
  },
  3: {
    name: 'Reach high',
    brief: 'Shape an elliptical orbit with the lowest and highest points given.',
    hints: [
      'Going faster than circular speed raises the far side of the orbit.',
      'v² = μ(2/r − 1/a), and 2a = perigee radius + apogee radius.',
      'Insert at the perigee altitude, at 0°. Find a first, then v.',
    ],
  },
  4: {
    name: 'Keep time',
    brief: 'Put the satellite into a near-circular orbit that takes exactly the time given.',
    hints: ['Higher orbits take longer.', 'T² = 4π²a³/μ, with T in seconds.', 'Solve for a, subtract 6371 km, then use the circular speed.'],
  },
  5: {
    name: 'Save fuel',
    brief: 'Match the same period as Mission 4, but with a limit on release speed.',
    hints: [
      'Period depends only on a, not on the orbit’s shape.',
      'At a fixed a, speed falls as r increases.',
      'Insert above the circular altitude, so you start at apogee.',
    ],
  },
};

const QUANTITY: Record<Quantity, { name: string; unit: string; decimals: number }> = {
  perigee: { name: 'Perigee', unit: ' km', decimals: 0 },
  apogee: { name: 'Apogee', unit: ' km', decimals: 0 },
  meanAltitude: { name: 'Mean altitude', unit: ' km', decimals: 0 },
  eccentricity: { name: 'Eccentricity', unit: '', decimals: 3 },
  period: { name: 'Period', unit: ' min', decimals: 1 },
  speed: { name: 'Speed', unit: ' km/s', decimals: 2 },
};
/** Limits are round numbers, so show them without padding zeros. */
const plain = (v: number) => format(v, Number.isInteger(v) ? 0 : 2);

/** The two requirements shown in the brief. */
export const goalsOf = (m: OrbitMission) =>
  requirementsOf(m)
    .slice(0, 2)
    .map(({ quantity, min, max }: Requirement) => {
      const { name, unit } = QUANTITY[quantity];
      const value =
        min !== undefined && max !== undefined ? `${plain((min + max) / 2)} ± ${plain((max - min) / 2)}${unit}` : min !== undefined ? `at least ${plain(min)}${unit}` : `at most ${plain(max!)}${unit}`;
      return { name, value };
    });

/** What was measured and what was needed. Adds decimals when rounding would make a miss look like a hit. */
export function explainMiss({ quantity, value, min, max }: Check): string {
  const { name, unit, decimals } = QUANTITY[quantity];
  const need = min !== undefined && max !== undefined ? `between ${plain(min)} and ${plain(max)}${unit}` : min !== undefined ? `at least ${plain(min)}${unit}` : `at most ${plain(max!)}${unit}`;
  if (value === null) return `The orbit has no ${name.toLowerCase()}. It needs one ${need}.`;
  let d = decimals;
  const looksFine = () => Number(value.toFixed(d)) >= (min ?? -Infinity) && Number(value.toFixed(d)) <= (max ?? Infinity);
  while (d < 6 && looksFine()) d++;
  return `${name} ${format(value, d)}${unit}. Needs ${need}.`;
}

export function duration(seconds: number): string {
  if (seconds < 90) return `${format(seconds)} s`;
  if (seconds < 3 * 3600) return `${format(seconds / 60)} min`;
  if (seconds < 72 * 3600) return `${format(seconds / 3600, 1)} h`;
  return `${format(seconds / 86400, 1)} days`;
}

export const OUTCOME: Record<OutcomeKind, string> = {
  escape: 'Escapes Earth',
  collision: 'Hits Earth',
  unsafe: 'Unsafe, too low',
  circular: 'Circular orbit',
  elliptical: 'Elliptical orbit',
};

export function explainFailure(result: OrbitResult, impactS: number | null): { title: string; lines: string[] } {
  if (result.outcome === 'collision') return { title: 'Hit Earth', lines: [`It reached the ground after ${duration(impactS ?? 0)}.`] };
  if (result.outcome === 'escape') return { title: 'Escaped Earth', lines: ['It is moving too fast for Earth’s gravity to bring it back.'] };
  if (result.outcome === 'unsafe') {
    const [line] = [explainMiss({ quantity: 'perigee', value: result.orbit.perigeeKm, min: SAFE_PERIGEE_KM, ok: false })];
    return { title: 'Unsafe orbit', lines: [line, 'Air would soon drag it down.'] };
  }
  return { title: 'Target missed', lines: result.checks.filter((c) => !c.ok).map(explainMiss) };
}

/** One sentence on why it worked. */
export function explainPass(m: OrbitMission, o: Orbit): string {
  const speed = `${format(o.release.speedKmS, 2)} km/s`;
  switch (m.id) {
    case 1:
      return 'The satellite is always falling, but it moves sideways fast enough to keep missing Earth.';
    case 2:
      return `At this height, ${speed} is almost exactly circular speed, so its altitude barely changes.`;
    case 3:
      return o.radiusKm < o.semiMajorKm!
        ? `${speed} is faster than circular speed here, so the far side of the orbit rose to ${format(o.apogeeKm!)} km.`
        : `${speed} is slower than circular speed here, so the far side of the orbit dropped to ${format(o.perigeeKm)} km.`;
    case 4:
      return `Period depends on size. Your semi-major axis is ${format(o.semiMajorKm!)} km, which takes ${format(o.periodS! / 60, 1)} min.`;
    case 5:
      return 'You released it near the top of its orbit, where it moves slowest. The size, and so the period, stayed the same.';
  }
}

/** Rings to draw for a mission. Missions 4 and 5 give no height, because working it out is the task. */
export function targetsOf(m: OrbitMission): { from: number; to: number; label: string; at: number }[] {
  if (m.id === 1) return [{ from: SAFE_PERIGEE_KM, to: 2000, label: 'Safe zone', at: 70 }];
  if (m.id === 2) return [{ from: m.targetAltitudeKm!, to: m.targetAltitudeKm!, label: `Target ${format(m.targetAltitudeKm!)} km`, at: 78 }];
  if (m.id === 3)
    return [
      { from: m.perigeeKm!, to: m.perigeeKm!, label: `Perigee ${format(m.perigeeKm!)} km`, at: 92 },
      { from: m.apogeeKm! - 150, to: m.apogeeKm! + 150, label: `Apogee ${format(m.apogeeKm!)} km`, at: 70 },
    ];
  return [];
}

const LEVELS = [3200, 5200, 8200, 13_000, 21_000, 34_000, 55_000];
/** Altitude the view must reach: steady zoom levels, so it doesn't twitch as sliders move. */
export const reachFor = (needKm: number) => LEVELS.find((l) => l >= needKm) ?? LEVELS.at(-1)!;
export const MAX_REACH_KM = LEVELS.at(-1)!;
/** Unbound paths are followed out to here. */
export const ESCAPE_REACH_KM = 21_000;
export const limitRadius = (o: Orbit) => EARTH_RADIUS_KM + (o.apogeeKm === null ? ESCAPE_REACH_KM : MAX_REACH_KM);
