import { CIRCULAR_ECCENTRICITY, EARTH_RADIUS_KM, MU_EARTH, SAFE_PERIGEE_KM } from './constants.ts';

/**
 * Two-body motion in the orbital plane. Units are km, km/s and s.
 *
 * Frame: Earth's centre is the origin. The satellite is released at (0, r) and moves towards +x,
 * so it travels clockwise. `sweep` angles are measured clockwise from the release point.
 */
export interface Release {
  altitudeKm: number;
  speedKmS: number;
  /** Above the local horizontal. */
  angleDeg: number;
}

export interface Orbit {
  release: Release;
  /** Distance from Earth's centre at release. */
  radiusKm: number;
  /** Radial (outward) and horizontal speed at release. */
  radialKmS: number;
  horizontalKmS: number;
  /** Specific energy, km²/s². Zero or more means it is not bound to Earth. */
  energy: number;
  /** Specific angular momentum, km²/s. */
  angularMomentum: number;
  eccentricity: number;
  /** Semi-latus rectum, km. */
  semiLatusKm: number;
  /** Altitudes. Negative means below the ground. */
  perigeeKm: number;
  /** Null when the orbit is not bound. So are the next two. */
  apogeeKm: number | null;
  semiMajorKm: number | null;
  periodS: number | null;
  /** True anomaly at release, radians from −π to π. Negative while descending. */
  startAnomaly: number;
}

export type OutcomeKind = 'escape' | 'collision' | 'unsafe' | 'circular' | 'elliptical';

export interface State {
  xKm: number;
  yKm: number;
  vxKmS: number;
  vyKmS: number;
  radiusKm: number;
  altitudeKm: number;
  speedKmS: number;
}

const TURN = 2 * Math.PI;
const clamp1 = (x: number) => Math.max(-1, Math.min(1, x));

export const circularSpeed = (radiusKm: number) => Math.sqrt(MU_EARTH / radiusKm);
export const escapeSpeed = (radiusKm: number) => Math.sqrt((2 * MU_EARTH) / radiusKm);
export const orbitalPeriod = (semiMajorKm: number) => TURN * Math.sqrt(semiMajorKm ** 3 / MU_EARTH);
export const semiMajorForPeriod = (periodS: number) => Math.cbrt(MU_EARTH * (periodS / TURN) ** 2);
/** Speed at a given radius on an orbit with a given semi-major axis (vis-viva). */
export const speedOnOrbit = (radiusKm: number, semiMajorKm: number) => Math.sqrt(MU_EARTH * (2 / radiusKm - 1 / semiMajorKm));

export function orbitFrom(release: Release): Orbit {
  const radiusKm = EARTH_RADIUS_KM + release.altitudeKm;
  const angle = (release.angleDeg * Math.PI) / 180;
  const radialKmS = release.speedKmS * Math.sin(angle);
  const horizontalKmS = release.speedKmS * Math.cos(angle);
  const energy = release.speedKmS ** 2 / 2 - MU_EARTH / radiusKm;
  const angularMomentum = radiusKm * horizontalKmS;
  const semiLatusKm = angularMomentum ** 2 / MU_EARTH;
  // Components of the eccentricity vector. Accurate even for nearly circular orbits.
  const eCos = semiLatusKm / radiusKm - 1;
  const eSin = (angularMomentum * radialKmS) / MU_EARTH;
  const eccentricity = Math.hypot(eCos, eSin);
  const bound = energy < -1e-9; // at exactly escape speed, rounding can land on either side of zero
  const semiMajorKm = bound ? -MU_EARTH / (2 * energy) : null;
  return {
    release,
    radiusKm,
    radialKmS,
    horizontalKmS,
    energy,
    angularMomentum,
    eccentricity,
    semiLatusKm,
    perigeeKm: semiLatusKm / (1 + eccentricity) - EARTH_RADIUS_KM,
    apogeeKm: semiMajorKm === null ? null : semiMajorKm * (1 + eccentricity) - EARTH_RADIUS_KM,
    semiMajorKm,
    periodS: semiMajorKm === null ? null : orbitalPeriod(semiMajorKm),
    startAnomaly: eccentricity === 0 ? 0 : Math.atan2(eSin, eCos),
  };
}

/** An orbit of a given size and shape, starting at perigee. */
export function orbitFromShape(semiMajorKm: number, eccentricity: number): Orbit {
  const radiusKm = semiMajorKm * (1 - eccentricity);
  return orbitFrom({ altitudeKm: radiusKm - EARTH_RADIUS_KM, speedKmS: speedOnOrbit(radiusKm, semiMajorKm), angleDeg: 0 });
}

/** True if the path meets the ground. An unbound path does so only if it starts by descending. */
export const hitsEarth = (orbit: Orbit) => orbit.perigeeKm < 0 && (orbit.semiMajorKm !== null || orbit.startAnomaly < 0);

export function outcomeOf(orbit: Orbit): OutcomeKind {
  if (hitsEarth(orbit)) return 'collision';
  if (orbit.semiMajorKm === null) return 'escape';
  if (orbit.perigeeKm < SAFE_PERIGEE_KM - 1e-6) return 'unsafe';
  return orbit.eccentricity <= CIRCULAR_ECCENTRICITY ? 'circular' : 'elliptical';
}

/** Stumpff functions C(z) and S(z). */
function stumpff(z: number): [number, number] {
  if (Math.abs(z) < 1e-3) return [1 / 2 - z / 24 + z ** 2 / 720, 1 / 6 - z / 120 + z ** 2 / 5040];
  const q = Math.sqrt(Math.abs(z));
  return z > 0 ? [(1 - Math.cos(q)) / z, (q - Math.sin(q)) / q ** 3] : [(Math.cosh(q) - 1) / -z, (Math.sinh(q) - q) / q ** 3];
}

/**
 * Position and velocity a time after release, in closed form (universal variables).
 * One method covers circles, ellipses and escapes, and the answer doesn't depend on animation steps.
 */
export function stateAt(orbit: Orbit, timeS: number): State {
  const { radiusKm: r0, radialKmS, horizontalKmS, semiMajorKm, periodS } = orbit;
  const t = periodS !== null ? timeS % periodS : timeS;
  const root = Math.sqrt(MU_EARTH);
  const alpha = semiMajorKm !== null ? 1 / semiMajorKm : (-2 * orbit.energy) / MU_EARTH;
  const k = (r0 * radialKmS) / root;

  // Solve for chi. The left side always rises with chi (its slope is the radius), so bracket the root and refine.
  const at = (chi: number) => {
    const z = alpha * chi ** 2;
    const [C, S] = stumpff(z);
    return {
      gap: k * chi ** 2 * C + (1 - alpha * r0) * chi ** 3 * S + r0 * chi - root * t,
      radius: k * chi * (1 - z * S) + (1 - alpha * r0) * chi ** 2 * C + r0,
      C,
      S,
      z,
    };
  };
  let low = 0;
  let high = 1;
  while (at(high).gap < 0) {
    low = high;
    high *= 2;
  }
  let chi = t === 0 ? 0 : (low + high) / 2;
  for (let i = 0; i < 100 && t !== 0; i++) {
    const { gap, radius } = at(chi);
    if (gap > 0) high = chi;
    else low = chi;
    const newton = chi - gap / radius;
    const next = newton > low && newton < high ? newton : (low + high) / 2;
    const done = Math.abs(next - chi) < 1e-11 * Math.max(1, chi);
    chi = next;
    if (done) break;
  }

  const { radius: r, C, S, z } = at(chi);
  const f = 1 - (chi ** 2 / r0) * C;
  const g = t - (chi ** 3 * S) / root;
  const fDot = (root / (r * r0)) * chi * (z * S - 1);
  const gDot = 1 - (chi ** 2 / r) * C;
  const vxKmS = gDot * horizontalKmS;
  const vyKmS = fDot * r0 + gDot * radialKmS;
  return {
    xKm: g * horizontalKmS,
    yKm: f * r0 + g * radialKmS,
    vxKmS,
    vyKmS,
    radiusKm: r,
    altitudeKm: r - EARTH_RADIUS_KM,
    speedKmS: Math.hypot(vxKmS, vyKmS),
  };
}

/** Clockwise angle from the release point, 0 to 2π. */
export const sweepOf = (state: { xKm: number; yKm: number }) => (Math.atan2(state.xKm, state.yKm) + TURN) % TURN;

const radiusAt = (orbit: Orbit, anomaly: number) => orbit.semiLatusKm / (1 + orbit.eccentricity * Math.cos(anomaly));
/** Size of the true anomaly where the path crosses a radius. */
const anomalyAt = (orbit: Orbit, radiusKm: number) => Math.acos(clamp1((orbit.semiLatusKm / radiusKm - 1) / orbit.eccentricity));

/** Time to reach a true anomaly for the first time after release. Bound orbits only. */
function timeToAnomaly(orbit: Orbit, anomaly: number): number {
  const e = orbit.eccentricity;
  const mean = (v: number) => {
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(v / 2), Math.sqrt(1 + e) * Math.cos(v / 2));
    return E - e * Math.sin(E);
  };
  const turn = (((mean(anomaly) - mean(orbit.startAnomaly)) % TURN) + TURN) % TURN;
  return (turn / TURN) * orbit.periodS!;
}

/** First time a condition on the state becomes true and stays true. Used for unbound paths. */
function firstTime(orbit: Orbit, reached: (s: State) => boolean): number {
  let high = 30;
  while (!reached(stateAt(orbit, high))) high += Math.max(30, high * 0.02);
  let low = Math.max(0, high - Math.max(60, high * 0.05));
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (reached(stateAt(orbit, mid))) high = mid;
    else low = mid;
  }
  return high;
}

export type FlightEnd = { kind: 'impact' | 'lap' | 'leaves'; timeS: number; anomaly: number };

/** How a flight ends: on the ground, after one full orbit, or by passing `limitRadiusKm`. */
export function flightEnd(orbit: Orbit, limitRadiusKm: number): FlightEnd {
  if (hitsEarth(orbit)) {
    let anomaly = -anomalyAt(orbit, EARTH_RADIUS_KM);
    if (anomaly < orbit.startAnomaly) anomaly += TURN;
    const timeS = orbit.periodS !== null ? timeToAnomaly(orbit, anomaly) : firstTime(orbit, (s) => s.radiusKm <= EARTH_RADIUS_KM);
    return { kind: 'impact', timeS, anomaly };
  }
  if (orbit.apogeeKm !== null && orbit.apogeeKm + EARTH_RADIUS_KM <= limitRadiusKm) {
    return { kind: 'lap', timeS: orbit.periodS!, anomaly: orbit.startAnomaly + TURN };
  }
  const anomaly = anomalyAt(orbit, limitRadiusKm);
  // The closed form loses precision when an ellipse is almost an escape.
  const closed = orbit.periodS !== null && orbit.eccentricity < 0.999;
  const timeS = closed ? timeToAnomaly(orbit, anomaly) : firstTime(orbit, (s) => s.radiusKm >= limitRadiusKm);
  return { kind: 'leaves', timeS, anomaly };
}

export interface PathPoint {
  xKm: number;
  yKm: number;
  sweep: number;
}

/** Points along the path from release to where the flight ends. */
export function pathOf(orbit: Orbit, end: FlightEnd, steps = 240): PathPoint[] {
  const total = end.anomaly - orbit.startAnomaly;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const sweep = (total * i) / steps;
    const r = radiusAt(orbit, orbit.startAnomaly + sweep);
    return { xKm: r * Math.sin(sweep), yKm: r * Math.cos(sweep), sweep };
  });
}

/** Area swept by the line from Earth to the satellite, km². It depends only on the time taken. */
export const areaSwept = (orbit: Orbit, durationS: number) => (orbit.angularMomentum / 2) * durationS;

/** Acceleration due to gravity, m/s². */
export const gravityAt = (radiusKm: number) => (MU_EARTH / radiusKm ** 2) * 1000;
