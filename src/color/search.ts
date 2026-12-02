import { candidates, separation, type Candidate } from "./candidates.js";
import { ColorError } from "./errors.js";
import type { Triple } from "./space.js";

function nearest(color: Candidate, others: Candidate[]): number {
  return Math.min(...others.map((other) => separation(color, other)));
}

function score(colors: Candidate[], accent: Candidate): number {
  return Math.min(
    ...colors.map((color, i) =>
      nearest(color, [accent, ...colors.slice(i + 1)]),
    ),
  );
}

function ascend(pools: Candidate[][], accent: Candidate): Candidate[] {
  const selected: Candidate[] = [];
  for (const pool of pools) {
    let best = pool[0];
    for (const color of pool)
      if (
        nearest(color, [accent, ...selected]) >
        nearest(best, [accent, ...selected])
      )
        best = color;
    selected.push(best);
  }
  for (let sweep = 0; sweep < 3; sweep++) {
    for (let i = 0; i < pools.length; i++) {
      const others = [accent, ...selected.filter((_, j) => j !== i)];
      let distance = nearest(selected[i], others);
      for (const color of pools[i]) {
        const next = nearest(color, others);
        if (next > distance) {
          selected[i] = color;
          distance = next;
        }
      }
    }
  }
  return selected;
}

/** Rotate in four-degree steps within the allowed 280-degree arc. */
export function search(
  fixed: (Candidate | undefined)[],
  accent: Candidate,
  hue: number,
  dark: boolean,
  backgrounds: Triple[],
): Candidate[] {
  let best: Candidate[] = [];
  let bestScore = -Infinity;
  for (let offset = 0; offset < 280; offset += 4) {
    const pools = fixed.map((color, i) =>
      color
        ? [color]
        : candidates(
            hue + 40 + (((i * 280) / fixed.length + offset) % 280),
            dark,
            backgrounds,
          ),
    );
    if (pools.some((pool) => pool.length === 0)) continue;
    const selected = ascend(pools, accent);
    const distance = score(selected, accent);
    if (distance > bestScore) {
      best = selected;
      bestScore = distance;
    }
  }
  if (best.length !== fixed.length)
    throw new ColorError(
      "No in-gamut palette candidates for the requested hue",
    );
  return best;
}
