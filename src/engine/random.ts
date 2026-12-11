/** Deterministic random source, so a seed always produces the same puzzle. */
export interface Random {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [0, bound). */
  int(bound: number): number;
  /** Shuffles the array in place and returns it. */
  shuffle<T>(items: T[]): T[];
}

/** Mulberry32: small, fast and identical on every JavaScript engine. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (bound: number) => Math.floor(next() * bound);
  const shuffle = <T>(items: T[]): T[] => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [items[i], items[j]] = [items[j] as T, items[i] as T];
    }
    return items;
  };
  return { next, int, shuffle };
}
