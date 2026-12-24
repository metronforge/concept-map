import type { Options, RunStep, Values } from "./record.js";

function alike(a: RunStep, b: RunStep) {
  return (
    a.visits.length === b.visits.length &&
    a.visits.every((visit, i) => {
      const other = b.visits[i];
      return (
        visit.node === other.node &&
        visit.edge === other.edge &&
        !!visit.reverse === !!other.reverse
      );
    })
  );
}

function omissions(steps: RunStep[], shorten: Options["shorten"]) {
  const omit = steps.map((step) => !!step.skip);
  if (!shorten) return omit;
  const { first, last } = shorten;
  if (![first, last].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new Error("shorten requires non-negative integer counts");
  for (let start = 0; start < steps.length;) {
    let end = start + 1;
    while (end < steps.length && alike(steps[start], steps[end])) end++;
    if (end - start > 1)
      omit.fill(true, start + first, Math.max(start, end - last));
    start = end;
  }
  return omit;
}

/** Collapse only closed steps. Keep the last assignment to each variable, in first-use order. */
function gap(
  steps: RunStep[],
  start: number,
  end: number,
  wording: Options["gap"],
): RunStep {
  const node = start
    ? steps[start - 1].visits.at(-1)!.node
    : steps[0].visits[0].node;
  const final = new Map<string, Values[string]>();
  for (let i = start; i < end; i++) {
    const { visits } = steps[i];
    if (visits.at(-1)!.node !== node)
      throw new Error(`Skipped step ${i + 1} must end at "${node}"`);
    for (const visit of visits)
      for (const [name, value] of Object.entries(visit.values))
        final.set(name, value);
  }
  const count = end - start;
  const { title, text } = wording?.(count) ?? {
    title: `Skipped ${count} step${count === 1 ? "" : "s"}`,
    text: "",
  };
  return {
    title,
    text,
    visits: [{ node, values: Object.fromEntries(final), log: [] }],
  };
}

export function* visibleSteps(steps: RunStep[], options: Options) {
  const omit = omissions(steps, options.shorten);
  for (let i = 0; i < steps.length;) {
    if (!omit[i]) {
      yield steps[i++];
      continue;
    }
    const start = i;
    while (omit[i]) i++;
    yield gap(steps, start, i, options.gap);
  }
}
