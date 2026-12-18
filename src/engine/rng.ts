export function nextRandom(rngState: number): { value: number; nextState: number } {
  let t = (rngState + 0x6d2b79f5) | 0;
  let nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export class SeededRng {
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    const res = nextRandom(this.state);
    this.state = res.nextState;
    return res.value;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function pickWeightedTop<T extends { score: number }>(
  scored: T[],
  rng: SeededRng,
  topMarginRatio = 0.40,
  maxCandidates = 5
): T {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const best = sorted[0];
  if (!best || sorted.length === 1) return best;

  const effectiveMargin = rng.next() < 0.12 ? Math.min(0.62, topMarginRatio + 0.18) : topMarginRatio;
  const minAllowed = best.score > 0 ? best.score * (1 - effectiveMargin) : best.score - 16;
  const candidates = sorted
    .filter((item) => item.score >= minAllowed && item.score > 0)
    .slice(0, maxCandidates);

  if (candidates.length <= 1) return best;

  const minScore = Math.min(...candidates.map((c) => c.score));
  const weights = candidates.map((c) => Math.pow(c.score - minScore + 8, 1.08));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  let roll = rng.next() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[0];
}
