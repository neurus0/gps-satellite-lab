import { LIGHT_SPEED_M_S, type Point } from './positioning.ts';

/** Demo D12: a flat slice through Earth, to scale, with positions in km from Earth's centre. */
export const GPS_RADIUS_KM = 26_560;
const KM_PER_MS = LIGHT_SPEED_M_S / 1e6;
export const kmOfMs = (ms: number) => ms * KM_PER_MS;
export const msOfKm = (km: number) => km / KM_PER_MS;

/** A point at this angle clockwise from straight up. */
export const onCircle = (radiusKm: number, angleDeg: number): Point => ({ xKm: radiusKm * Math.sin((angleDeg * Math.PI) / 180), yKm: radiusKm * Math.cos((angleDeg * Math.PI) / 180) });

export interface PlaneFix extends Point {
  /** Receiver clock error found, as distance. 0 when it isn't solved for. */
  clockKm: number;
}

/**
 * Best position from measured distances, starting at Earth's centre as real receivers do.
 * With `clock`, one more unknown is solved: an error shared by every distance. Null if there are too few satellites.
 */
export function solvePlane(satellites: Point[], measuredKm: number[], clock: boolean): PlaneFix | null {
  const size = clock ? 3 : 2;
  if (satellites.length < size) return null;
  const s = [0, 0, 0];
  for (let i = 0; i < 50; i++) {
    const n = Array.from({ length: size }, () => new Array<number>(size + 1).fill(0));
    satellites.forEach((q, k) => {
      const [dx, dy] = [s[0]! - q.xKm, s[1]! - q.yKm];
      const far = Math.max(1, Math.hypot(dx, dy));
      const row = [dx / far, dy / far, 1].slice(0, size);
      const miss = measuredKm[k]! - far - s[2]!;
      row.forEach((a, r) => {
        row.forEach((b, c) => (n[r]![c]! += a * b));
        n[r]![size]! += a * miss;
      });
    });
    // Gauss-Jordan with row swaps.
    for (let c = 0; c < size; c++) {
      const best = n.reduce((m, row, r) => (r >= c && Math.abs(row[c]!) > Math.abs(n[m]![c]!) ? r : m), c);
      [n[c], n[best]] = [n[best]!, n[c]!];
      if (Math.abs(n[c]![c]!) < 1e-9) return null;
      n.forEach((row, r) => {
        const f = r === c ? 0 : row[c]! / n[c]![c]!;
        if (f) for (let k = c; k <= size; k++) row[k]! -= f * n[c]![k]!;
      });
    }
    const step = n.map((row, r) => row[size]! / row[r]!);
    step.forEach((v, r) => (s[r]! += v));
    if (Math.hypot(...step) < 1e-7) break;
  }
  return { xKm: s[0]!, yKm: s[1]!, clockKm: s[2]! };
}

/** The two places where two distance circles cross, if they do. */
export function crossings(a: Point, ra: number, b: Point, rb: number): Point[] {
  const d = Math.hypot(b.xKm - a.xKm, b.yKm - a.yKm);
  const along = (ra * ra - rb * rb + d * d) / (2 * d);
  const h2 = ra * ra - along * along;
  if (h2 < 0) return [];
  const [ux, uy] = [(b.xKm - a.xKm) / d, (b.yKm - a.yKm) / d];
  const h = Math.sqrt(h2);
  return [1, -1].map((s) => ({ xKm: a.xKm + along * ux - s * h * uy, yKm: a.yKm + along * uy + s * h * ux }));
}

/** Average error and scatter of many answers. The average shows bias, and the spread shows precision. */
export function scatterOf(errors: { x: number; y: number }[]): { biasKm: number; meanX: number; meanY: number; spreadKm: number } {
  const n = errors.length || 1;
  const meanX = errors.reduce((s, e) => s + e.x, 0) / n;
  const meanY = errors.reduce((s, e) => s + e.y, 0) / n;
  return { meanX, meanY, biasKm: Math.hypot(meanX, meanY), spreadKm: Math.sqrt(errors.reduce((s, e) => s + (e.x - meanX) ** 2 + (e.y - meanY) ** 2, 0) / n) };
}
