/** Demo D05: electricity on a small satellite in low orbit. Round example numbers. */
export const POWER = { lapMin: 95, sunMin: 60, panelsW: 1800, usedW: 1000, batteryWh: 1500 };
export type Broken = 'none' | 'panels' | 'battery';

export interface PowerState {
  sunlit: boolean;
  fromPanelsW: number;
  /** Charge left, 0 to 1. */
  charge: number;
  running: boolean;
}

/** Follows the battery minute by minute. The satellite starts full, as it comes into sunlight. */
export function powerAt(minutes: number, broken: Broken): PowerState {
  const { lapMin, sunMin, panelsW, usedW, batteryWh } = POWER;
  let wh = broken === 'battery' ? 0 : batteryWh;
  const step = 0.25;
  const at = (t: number) => {
    const sunlit = t % lapMin < sunMin;
    return { sunlit, fromPanelsW: sunlit && broken !== 'panels' ? panelsW : 0 };
  };
  for (let t = 0; t + step <= minutes; t += step) {
    if (broken === 'battery') break;
    const spare = at(t).fromPanelsW - usedW;
    wh = Math.min(batteryWh, Math.max(0, wh + (spare * step) / 60));
  }
  const now = at(minutes);
  return { ...now, charge: wh / batteryWh, running: now.fromPanelsW >= usedW || wh > 0 };
}
