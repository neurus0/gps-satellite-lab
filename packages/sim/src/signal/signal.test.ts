import { describe, expect, it } from 'vitest';
import { POWER, powerAt } from './power.ts';
import { beamWidthDeg, linkBudget, lookAt, pathLossDb, travelMs, wattsOf, wavelengthM } from './signal.ts';

const MUMBAI = { name: 'Mumbai', latitudeDeg: 19.08, longitudeDeg: 72.88 };
const at = (latitudeDeg: number, longitudeDeg: number) => ({ name: '', latitudeDeg, longitudeDeg });

describe('D07 to D09', () => {
  it('travel time depends on distance only', () => {
    expect(travelMs(35_786)).toBeCloseTo(119.37, 2);
    expect(travelMs(384_400)).toBeCloseTo(1282.2, 1);
  });
  it('higher frequency means shorter waves', () => {
    expect(wavelengthM(1)).toBeCloseTo(0.2998, 4);
    expect(wavelengthM(1.57542)).toBeCloseTo(0.1903, 4);
    expect(wavelengthM(12) * 12).toBeCloseTo(wavelengthM(30) * 30, 12);
  });
  it('a 1 m dish at 12 GHz has a beam under 2° wide', () => expect(beamWidthDeg(12, 1)).toBeCloseTo(1.75, 2));
  it('ground to GEO to ground takes at least about 239 ms', () => {
    const below = lookAt(at(0, 83), 83, 35_786);
    expect(below.rangeKm).toBeCloseTo(35_786, 6);
    expect(below.elevationDeg).toBeCloseTo(90, 3);
    expect(2 * travelMs(below.rangeKm)).toBeCloseTo(238.7, 1);
  });
  it('Mumbai sees 83° E high in the sky, and the far side not at all', () => {
    const m = lookAt(MUMBAI, 83, 35_786);
    expect(m.elevationDeg).toBeGreaterThan(60);
    expect(m.rangeKm).toBeGreaterThan(35_786);
    expect(m.rangeKm).toBeLessThan(37_000);
    expect(lookAt(MUMBAI, -100, 35_786).elevationDeg).toBeLessThan(0);
  });
  it('GEO disappears near 81° from the point below it', () => {
    expect(lookAt(at(81.2, 0), 0, 35_786).elevationDeg).toBeGreaterThan(0);
    expect(lookAt(at(81.4, 0), 0, 35_786).elevationDeg).toBeLessThan(0);
  });
});

describe('D10 link budget', () => {
  it('path loss matches the reference case', () => {
    expect(pathLossDb(1000, 1000)).toBeCloseTo(152.45, 2);
    expect(pathLossDb(2000, 1000) - pathLossDb(1000, 1000)).toBeCloseTo(6.02, 2);
  });
  it('a GPS signal arrives near −125 dBm, as published', () => {
    const r = linkBudget({ powerDbm: 44, sendGainDbi: 13, receiveGainDbi: 0, frequencyMHz: 1575, distanceKm: 20_200, otherLossDb: 1, sensitivityDbm: -145 });
    expect(r.receivedDbm).toBeCloseTo(-126.5, 1);
    expect(r.marginDb).toBeCloseTo(18.5, 1);
  });
  it('30 dBm is 1 W', () => expect(wattsOf(30)).toBeCloseTo(1, 9));
});

describe('D05 power', () => {
  it('a healthy satellite survives every night and recharges', () => {
    const night = powerAt(POWER.lapMin - 0.25, 'none');
    expect(night.sunlit).toBe(false);
    expect(night.charge).toBeCloseTo(1 - 35 / 60 / 1.5, 1);
    expect(powerAt(POWER.lapMin * 10 + 59, 'none').charge).toBe(1);
    for (let t = 0; t < 950; t += 5) expect(powerAt(t, 'none').running).toBe(true);
  });
  it('without panels it dies after 90 minutes, and without a battery it dies every night', () => {
    expect([powerAt(89, 'panels').running, powerAt(91, 'panels').running]).toEqual([true, false]);
    expect([powerAt(30, 'battery').running, powerAt(70, 'battery').running, powerAt(100, 'battery').running]).toEqual([true, false, true]);
  });
});
