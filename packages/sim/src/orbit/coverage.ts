import { EARTH_EQUATOR_KM } from './constants.ts';

/** Angle at Earth's centre from the point below the satellite to the edge of what it can see, radians. */
export const footprintAngle = (altitudeKm: number, earthRadiusKm = EARTH_EQUATOR_KM) => Math.acos(earthRadiusKm / (earthRadiusKm + altitudeKm));

/** Share of Earth's surface visible at one moment, 0 to 0.5. Counts places where the satellite is on the horizon. */
export const visibleShare = (altitudeKm: number, earthRadiusKm = EARTH_EQUATOR_KM) => (1 - Math.cos(footprintAngle(altitudeKm, earthRadiusKm))) / 2;

/** Furthest latitude passed over by an orbit, degrees. */
export const highestLatitude = (inclinationDeg: number) => (inclinationDeg <= 90 ? inclinationDeg : 180 - inclinationDeg);

/** Point on a tilted circular orbit seen from the side: x to the right, y north, z towards the viewer. Unit radius. */
export function tiltedPoint(phase: number, inclinationDeg: number): [number, number, number] {
  const i = (inclinationDeg * Math.PI) / 180;
  return [Math.cos(phase), Math.sin(phase) * Math.sin(i), -Math.sin(phase) * Math.cos(i)];
}
