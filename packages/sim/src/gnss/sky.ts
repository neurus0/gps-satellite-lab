/** Demo D13: satellites by direction, in three dimensions, with four unknowns: east, north, up and the receiver clock. */
export interface SkySatellite {
  /** Degrees clockwise from north. */
  azimuthDeg: number;
  elevationDeg: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
/** Range error caused by a position error east, north and up, and by the clock. */
const rowOf = ({ azimuthDeg: a, elevationDeg: e }: SkySatellite) => [-Math.cos(rad(e)) * Math.sin(rad(a)), -Math.cos(rad(e)) * Math.cos(rad(a)), -Math.sin(rad(e)), 1];

/** Inverse of a small square matrix, or null if it has none. */
function invert(m: number[][]): number[][] | null {
  const n = m.length;
  const a = m.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    const best = a.reduce((p, row, r) => (r >= c && Math.abs(row[c]!) > Math.abs(a[p]![c]!) ? r : p), c);
    [a[c], a[best]] = [a[best]!, a[c]!];
    const pivot = a[c]![c]!;
    if (Math.abs(pivot) < 1e-9) return null;
    a[c] = a[c]!.map((v) => v / pivot);
    a.forEach((row, r) => {
      const f = row[c]!;
      if (r !== c && f) a[r] = row.map((v, k) => v - f * a[c]![k]!);
    });
  }
  return a.map((row) => row.slice(n));
}

export interface SkyGeometry {
  /** Dilution of precision: position in 3D, horizontal, vertical. */
  pdop: number;
  hdop: number;
  vdop: number;
  /** Position error from one set of range errors. */
  fix: (errorsM: number[]) => { eastM: number; northM: number; upM: number };
}

/** Null with fewer than four satellites, or four that can't fix a position. */
export function skyGeometry(satellites: SkySatellite[]): SkyGeometry | null {
  if (satellites.length < 4) return null;
  const rows = satellites.map(rowOf);
  const q = invert([0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => rows.reduce((s, r) => s + r[i]! * r[j]!, 0))));
  if (!q) return null;
  const [e, n, u] = [q[0]![0]!, q[1]![1]!, q[2]![2]!];
  return {
    pdop: Math.sqrt(e + n + u), hdop: Math.sqrt(e + n), vdop: Math.sqrt(u),
    fix: (errorsM) => {
      const y = [0, 1, 2, 3].map((i) => rows.reduce((s, r, k) => s + r[i]! * errorsM[k]!, 0));
      const [eastM, northM, upM] = q.map((row) => row.reduce((s, v, i) => s + v * y[i]!, 0)) as [number, number, number, number];
      return { eastM, northM, upM };
    },
  };
}

/** Is it above the hills, and clear of tall buildings on both sides of a north-south street? */
export function inView({ azimuthDeg, elevationDeg }: SkySatellite, hillsDeg: number, streetHeightToHalfWidth = 0): boolean {
  return elevationDeg >= hillsDeg && Math.tan(rad(elevationDeg)) >= streetHeightToHalfWidth * Math.abs(Math.sin(rad(azimuthDeg)));
}
