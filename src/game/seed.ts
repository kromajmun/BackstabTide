import { mulberry32, type Rng } from '../engine/rng';

/** Seed dérivée stable : même run + mêmes clés → même seed (rejouable, sauvegardable). */
export function deriveSeed(base: number, ...parts: (string | number)[]): number {
  let h = 2166136261 ^ base;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const rngFor = (base: number, ...parts: (string | number)[]): Rng =>
  mulberry32(deriveSeed(base, ...parts));

/** Tire `n` éléments distincts. */
export function pickN<T>(items: T[], n: number, rng: Rng, weight: (x: T) => number = () => 1): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length > 0) {
    const total = pool.reduce((s, x) => s + weight(x), 0);
    let r = rng() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      r -= weight(pool[i]);
      if (r < 0) break;
    }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
