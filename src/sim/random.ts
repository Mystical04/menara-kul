/**
 * Seeded random numbers: the same seed always gives the same numbers, so a shift can be
 * replayed exactly and tests don't change from run to run. (Math.random can't be seeded.)
 */
export type Random = () => number; // 0 <= n < 1, like Math.random

/** mulberry32: a tiny, fast, well-tested 32-bit generator. */
export function createRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from min to max, both included. */
export const randomInt = (rng: Random, min: number, max: number) =>
  min + Math.floor(rng() * (max - min + 1));

/** One item, picked at random. */
export const pick = <T>(rng: Random, items: readonly T[]): T =>
  items[Math.floor(rng() * items.length)];

/** One item, where an item with weight 4 comes up twice as often as one with weight 2. */
export function pickWeighted<T extends { weight: number }>(rng: Random, items: readonly T[]): T {
  let r = rng() * items.reduce((sum, i) => sum + i.weight, 0);
  for (const item of items) {
    r -= item.weight;
    if (r < 0) return item;
  }
  return items[items.length - 1];
}

/** A shuffled copy (Fisher–Yates). */
export function shuffle<T>(rng: Random, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
