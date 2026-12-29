import { EARTH_EQUATOR_KM, LIGHT_KM_S } from '../orbit/constants.ts';

/** Demos D07 to D10: radio signals. In vacuum they all travel at the speed of light, whatever their frequency. */
export const travelMs = (km: number) => (km / LIGHT_KM_S) * 1000;
export const wavelengthM = (frequencyGHz: number) => LIGHT_KM_S / 1e6 / frequencyGHz;

/** Approximate width of a dish's beam, between the directions where it is half as strong. */
export const beamWidthDeg = (frequencyGHz: number, dishM: number) => (70 * wavelengthM(frequencyGHz)) / dishM;

export interface Place {
  name: string;
  latitudeDeg: number;
  longitudeDeg: number;
}
const rad = (d: number) => (d * Math.PI) / 180;

/** Straight-line distance to a satellite above the equator, and how high it stands in the sky. Below 0° it can't be seen. */
export function lookAt(place: Place, satelliteLongitudeDeg: number, altitudeKm: number): { rangeKm: number; elevationDeg: number } {
  const [r, s] = [EARTH_EQUATOR_KM, EARTH_EQUATOR_KM + altitudeKm];
  const cosine = Math.cos(rad(place.latitudeDeg)) * Math.cos(rad(place.longitudeDeg - satelliteLongitudeDeg));
  const rangeKm = Math.sqrt(r * r + s * s - 2 * r * s * cosine);
  return { rangeKm, elevationDeg: (Math.asin(Math.max(-1, Math.min(1, (s * cosine - r) / rangeKm))) * 180) / Math.PI };
}

/** Loss from the signal spreading out in empty space, dB. */
export const pathLossDb = (distanceKm: number, frequencyMHz: number) => 32.45 + 20 * Math.log10(distanceKm) + 20 * Math.log10(frequencyMHz);

export interface Link {
  powerDbm: number;
  sendGainDbi: number;
  receiveGainDbi: number;
  frequencyMHz: number;
  distanceKm: number;
  otherLossDb: number;
  /** Weakest signal the receiver can use. */
  sensitivityDbm: number;
}
export interface LinkResult {
  lossDb: number;
  receivedDbm: number;
  marginDb: number;
}
export function linkBudget(l: Link): LinkResult {
  const lossDb = pathLossDb(l.distanceKm, l.frequencyMHz);
  const receivedDbm = l.powerDbm + l.sendGainDbi + l.receiveGainDbi - lossDb - l.otherLossDb;
  return { lossDb, receivedDbm, marginDb: receivedDbm - l.sensitivityDbm };
}
export const wattsOf = (dbm: number) => 10 ** (dbm / 10) / 1000;
