import { LIGHT_KM_S, MU_EARTH } from '../orbit/constants.ts';

/** Demo D15: how much faster a clock in a circular orbit runs than one on the ground. Earth's spin is left out: it changes the total by about 0.1 µs a day. */
const DAY_US = 86_400 * 1e6;

export interface ClockRates {
  /** Weaker gravity makes the clock run fast. */
  gravityUs: number;
  /** Speed makes it run slow, so this is negative. */
  speedUs: number;
  netUs: number;
}
/** Microseconds gained each day at this orbit radius. */
export function clockRates(radiusKm: number, groundKm: number): ClockRates {
  const k = MU_EARTH / LIGHT_KM_S ** 2;
  const gravityUs = k * (1 / groundKm - 1 / radiusKm) * DAY_US;
  const speedUs = (-k / (2 * radiusKm)) * DAY_US;
  return { gravityUs, speedUs, netUs: gravityUs + speedUs };
}
/** The two effects cancel here. */
export const balanceRadiusKm = (groundKm: number) => 1.5 * groundKm;
export const rangeErrorKm = (clockUs: number) => (clockUs * LIGHT_KM_S) / 1e6;
