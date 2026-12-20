import { routingPolicy } from "../../dist/layout/screen-drawing.js";

// CI guards every measure independently, even when another one improves.
const lower = ["rawHard", "refinedHard", "rawCrossings", "refinedCrossings"];
const higher = ["withinRank", "rank"];

function measures(before, after, { fail, improved }) {
  for (const key of [...lower, ...higher, "pinDistance", "bends"]) {
    const from = before[key],
      to = after[key];
    if (!Number.isFinite(from) || !Number.isFinite(to))
      fail(`invalid measure ${key}`);
    else if (higher.includes(key) ? to < from : to > from)
      fail(`worse ${key} ${from} -> ${to}`);
    else if (from !== to) improved(key, from, to);
  }
}

function viewport(before, after, { fail, improved }) {
  for (const id of after) if (!before.includes(id)) fail(`new fact ${id}`);
  for (const id of before)
    if (!after.includes(id)) improved(id, "outside", "inside");
}

function comparePair(id, from, to, margin, { fail, improved }) {
  if (!from) return fail(`new fact ${id}`);
  if (!to) return improved(id, from.band, "clear");
  if (to.band !== from.band) {
    if (to.band === "defect") fail(`entered defect band ${id}`);
    else improved(id, from.band, to.band);
  }
  if (to.depth > from.depth + margin)
    fail(`deeper ${id} ${from.depth} -> ${to.depth}`);
  else if (to.depth < from.depth) improved(id, from.depth, to.depth);
}

// Negative depths are clear gaps. They cannot pay for an overlap elsewhere.
const covered = (pair) => Math.max(0, pair?.depth ?? 0);

function comparePairs(before, after, result) {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  const deeper = [];
  let start = 0,
    end = 0,
    budget = routingPolicy.tolerance;
  for (const id of [...ids].sort()) {
    const from = before[id],
      to = after[id];
    const margin =
      routingPolicy.tolerance + (from?.allowance ?? 0) + (to?.allowance ?? 0);
    comparePair(id, from, to, margin, result);
    start += covered(from);
    end += covered(to);
    if (covered(to) > covered(from)) {
      deeper.push(id);
      // Spend the largest applicable pair margin only once for the drawing.
      budget = Math.max(budget, margin);
    }
  }
  if (end > start + budget)
    result.fail(`total depth ${start} -> ${end} ${deeper.join(" ")}`);
  else if (end < start) result.improved("totalDepth", start, end);
}

export function compareCase(name, before, after) {
  const failures = [],
    improvements = [];
  const report = {
    fail: (rule) => failures.push(`${name} ${rule}`),
    improved: (measure, from, to) =>
      improvements.push(`improved: ${name} ${measure} ${from} -> ${to}`),
  };
  if (!before) report.fail("missing baseline case");
  else if (!after) report.fail("missing drawing case");
  else {
    comparePairs(before.pairs, after.pairs, report);
    viewport(before.viewport, after.viewport, report);
    for (const id of after.broken)
      report.fail(`broken required constraint ${id}`);
    for (const id of before.broken)
      if (!after.broken.includes(id)) report.improved(id, "broken", "holds");
    measures(before, after, report);
  }
  return { failures, improvements: failures.length ? [] : improvements };
}
