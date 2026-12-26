import type { orderChannels } from "./channel-order.js";
import type { sharedBends } from "./channel-bends.js";

type Group = ReturnType<typeof orderChannels>[number];
type Bend = ReturnType<typeof sharedBends>[number];
type Step = (count?: number) => void;
type Matrix = {
  n: number;
  before: Uint8Array;
  used: Uint8Array;
  links: Map<number, Pair[]>;
};
type Pair = [Matrix, number, number];

function link(from: Pair, to: Pair) {
  const [matrix, a, b] = from;
  const key = a * matrix.n + b;
  const rules = matrix.links.get(key) ?? [];
  rules.push(to);
  matrix.links.set(key, rules);
}

function linkedMatrices(
  component: number[],
  groups: Group[],
  bends: Bend[],
  step: Step,
) {
  const matrices = new Map(
    component.map((index) => {
      const n = groups[index].segments.length;
      step(n * n);
      const matrix: Matrix = {
        n,
        before: new Uint8Array(n * n),
        used: new Uint8Array(n),
        links: new Map(),
      };
      return [index, matrix] as const;
    }),
  );
  for (const { horizontal: h, vertical: v, sameOrder } of bends) {
    step();
    const hm = matrices.get(h.group),
      vm = matrices.get(v.group);
    if (!hm || !vm) continue;
    const [a, b] = h.segments;
    const [c, d] = sameOrder ? v.segments : [...v.segments].reverse();
    link([hm, a, b], [vm, c, d]);
    link([hm, b, a], [vm, d, c]);
    link([vm, c, d], [hm, a, b]);
    link([vm, d, c], [hm, b, a]);
  }
  return matrices;
}

/** A new comparison implies every predecessor/successor combination.
 * Send implied comparisons across bends as well as explicit decisions. */
function propagate(pending: Pair[], trail: Pair[], step: Step) {
  for (const [m, a, b] of pending) {
    step();
    const { n, before, links } = m;
    if (a === b || before[b * n + a]) return false;
    if (before[a * n + b]) continue;
    step(n);
    for (let i = 0; i < n; i++) {
      if (i !== a && !before[i * n + a]) continue;
      step(n);
      for (let j = 0; j < n; j++) {
        const key = i * n + j;
        if ((j !== b && !before[b * n + j]) || before[key]) continue;
        before[key] = 1;
        trail.push([m, i, j]);
        const equivalents = links.get(key);
        if (equivalents) {
          step(equivalents.length);
          for (const pair of equivalents) pending.push(pair);
        }
      }
    }
  }
  return true;
}

function undo(trail: Pair[], mark: number, step: Step) {
  step(trail.length - mark);
  while (trail.length > mark) {
    const [matrix, a, b] = trail.pop()!;
    matrix.before[a * matrix.n + b] = 0;
  }
}

function choose(matrix: Matrix, at: number, trail: Pair[], step: Step) {
  const pending: Pair[] = [];
  step(matrix.n);
  for (let i = 0; i < matrix.n; i++)
    if (!matrix.used[i]) pending.push([matrix, at, i]);
  return propagate(pending, trail, step);
}

/** Prefix DFS keeps the same group and segment order as whole-order DFS. */
function search(slots: Matrix[], trail: Pair[], step: Step) {
  const next = new Uint32Array(slots.length);
  const marks = new Uint32Array(slots.length);
  for (let depth = 0; depth < slots.length;) {
    step();
    const matrix = slots[depth];
    const at = next[depth]++;
    if (at === matrix.n) {
      next[depth] = 0;
      if (!depth) return null;
      const previous = slots[--depth];
      previous.used[next[depth] - 1] = 0;
      undo(trail, marks[depth], step);
    } else if (!matrix.used[at]) {
      marks[depth] = trail.length;
      matrix.used[at] = 1;
      if (choose(matrix, at, trail, step)) depth++;
      else {
        matrix.used[at] = 0;
        undo(trail, marks[depth], step);
      }
    }
  }
  return next;
}

export function solvePairs(
  component: number[],
  groups: Group[],
  bends: Bend[],
  step: Step,
) {
  const matrices = linkedMatrices(component, groups, bends, step);
  const trail: Pair[] = [];
  const rules = component.flatMap((index) => {
    step(groups[index].constraints.length);
    const matrix = matrices.get(index)!;
    return groups[index].constraints.map(({ before, after }): Pair => [
      matrix,
      before,
      after,
    ]);
  });
  if (!propagate(rules, trail, step)) return null;
  const slots = [...matrices.values()].flatMap((matrix) =>
    Array<Matrix>(matrix.n).fill(matrix),
  );
  const chosen = search(slots, trail, step);
  if (!chosen) return null;
  let at = 0;
  return [...matrices.values()].map(({ n }) =>
    Array.from({ length: n }, () => chosen[at++] - 1),
  );
}
