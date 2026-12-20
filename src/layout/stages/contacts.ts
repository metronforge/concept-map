import type { Contact, LayoutReport } from "./quality.js";
import type { Drawn } from "./drawn.js";
import {
  circleGap,
  circleRectGap,
  crossings,
  rectGap,
  segmentRectGap,
  type Rect,
  type Vec,
} from "./plane.js";

/** Records a contact when the gap is below the margin. */
export type Judge = (
  list: Contact[],
  a: string,
  b: string,
  gap: number,
) => void;

export function crossingPairs({ edges }: Drawn): LayoutReport["crossings"] {
  const result: LayoutReport["crossings"] = { count: 0, pairs: [] };
  edges.forEach((e, i) => {
    for (const other of edges.slice(i + 1)) {
      let count = 0;
      for (const a of e.lines)
        for (const b of other.lines) count += crossings(a, b).length;
      if (!count) continue;
      result.count += count;
      result.pairs.push([e.id, other.id]);
    }
  });
  return result;
}

export function labelContacts(
  d: Drawn,
  judge: Judge,
  boxesOnly = false,
): LayoutReport["labels"] {
  const out: LayoutReport["labels"] = { labels: [], lines: [], boxes: [] };
  d.labels.forEach((label, i) => {
    const a = `label:${label.id}`;
    if (!boxesOnly) {
      for (const other of d.labels.slice(i + 1))
        judge(
          out.labels,
          a,
          `label:${other.id}`,
          rectGap(label.box, other.box),
        );
      for (const e of d.edges)
        judge(out.lines, a, `line:${e.id}`, lineGap(e, label.box));
    }
    for (const n of d.nodes)
      judge(out.boxes, a, `node:${n.id}`, rectGap(label.box, n.box));
  });
  return out;
}

export function stepContacts(d: Drawn, judge: Judge): LayoutReport["steps"] {
  const out: LayoutReport["steps"] = { labels: [], boxes: [], steps: [] };
  const r = d.radius;
  const numbers = [...d.nodeSteps, ...d.steps];
  numbers.forEach((step) => {
    for (const label of d.labels)
      judge(
        out.labels,
        `label:${label.id}`,
        step.id,
        circleRectGap(step.at, r, label.box),
      );
  });
  out.boxes = numberBoxContacts(d, judge);
  // Only numbers painted in the same state can cover each other; a contact
  // names one such state.
  numbers.forEach((step, i) => {
    for (const other of numbers.slice(i + 1)) {
      const when = d.together(step.id, other.id);
      if (!when) continue;
      const before = out.steps.length;
      judge(out.steps, step.id, other.id, circleGap(step.at, r, other.at, r));
      if (out.steps.length > before) out.steps[before]!.when = when;
    }
  });
  // Callout markers are always painted; a row of visit numbers must not
  // meet them.
  for (const callout of d.callouts)
    for (const step of d.nodeSteps)
      judge(
        out.steps,
        callout.id,
        step.id,
        circleGap(callout.at, callout.radius, step.at, r),
      );
  return out;
}

/** Numbers against boxes. A visit number sits on its own node's top edge on
 * purpose; there it must only not run past the box's left corner. */
export function numberBoxContacts(d: Drawn, judge: Judge): Contact[] {
  const out: Contact[] = [];
  for (const step of [...d.steps, ...d.nodeSteps])
    for (const n of d.nodes) {
      if ("node" in step && step.node === n.id) {
        const gap = step.at[0] - d.radius - n.box[0];
        if (gap < 0) judge(out, `node-row-end:${n.id}`, step.id, gap);
        continue;
      }
      judge(
        out,
        `node:${n.id}`,
        step.id,
        circleRectGap(step.at, d.radius, n.box),
      );
    }
  return out;
}

export function lineContacts(
  d: Drawn,
  judge: Judge,
): Pick<LayoutReport["lines"], "boxes"> {
  const out: Pick<LayoutReport["lines"], "boxes"> = { boxes: [] };
  for (const e of d.edges)
    for (const n of d.nodes)
      if (n.id !== e.from && n.id !== e.to)
        judge(out.boxes, `node:${n.id}`, `line:${e.id}`, lineGap(e, n.box));
  return out;
}

/** The gap to the chords less their flattening bound, so a curve that
 * reaches the box between two chords is never reported clear. */
export function lineGap(
  { lines, error }: Pick<Drawn["edges"][number], "lines" | "error">,
  box: Rect,
): number {
  let gap = Infinity;
  for (const line of lines)
    for (let k = 1; k < line.length; k++)
      gap = Math.min(gap, segmentRectGap(line[k - 1], line[k], box));
  return gap - error;
}
