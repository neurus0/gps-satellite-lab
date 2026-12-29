import { LIGHT_SPEED_M_S } from './positioning.ts';

/** Demo D14: a signal bouncing off one tall vertical wall behind the receiver. */
export const GPS_L1_MHZ = 1575.42;
export const GPS_L1_WAVELENGTH_M = LIGHT_SPEED_M_S / (GPS_L1_MHZ * 1e6);
/** How fast a GPS satellite's direction changes, seen from Earth's centre. */
export const GPS_DEG_PER_S = 360 / 43_082;

const rad = (d: number) => (d * Math.PI) / 180;
/** Extra distance of the reflected path. The satellite is so far away that both rays arrive parallel. */
export const extraPathM = (wallM: number, elevationDeg: number) => 2 * wallM * Math.cos(rad(elevationDeg));
/** How far above the receiver the signal hits the wall. */
export const bounceHeightM = (wallM: number, elevationDeg: number) => wallM * Math.tan(rad(elevationDeg));

/**
 * Range error when the direct signal and its echo arrive together. Depends on whether the two waves
 * add or cancel. Holds while the extra path is short compared with a code chip of 293 m.
 */
export function mixedErrorM(extraM: number, strength: number): number {
  const phase = (2 * Math.PI * extraM) / GPS_L1_WAVELENGTH_M + Math.PI; // a reflection flips the wave
  const c = strength * Math.cos(phase);
  return (extraM * c) / (1 + c);
}
/** Largest errors either way. */
export const mixedLimitsM = (extraM: number, strength: number): [number, number] => [(-extraM * strength) / (1 - strength), (extraM * strength) / (1 + strength)];
