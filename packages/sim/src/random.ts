/** Repeatable random numbers from a text seed. The same seed gives the same numbers in any browser and on the server. */
export function randomFrom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 4; i++) next(); // similar seeds start close together
  return next;
}

/** A whole multiple of `step` from min to max, both included, all equally likely. */
export function pickStep(random: () => number, min: number, max: number, step: number): number {
  return min + Math.floor(random() * (Math.round((max - min) / step) + 1)) * step;
}

/** Bell-curve noise with the given spread. Values beyond the limit are drawn again. */
export function noise(random: () => number, sigma: number, limit: number): number {
  for (;;) {
    const v = sigma * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    if (Math.abs(v) <= limit) return v;
  }
}
