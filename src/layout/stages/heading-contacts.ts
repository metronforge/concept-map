import type { ResolvedMap } from "../../schema.js";
import type { Drawn } from "./drawn.js";
import type { LayoutReport } from "./quality.js";
import type { contactInputs } from "./contact-inputs.js";
import { headingShapes } from "./headings.js";
import { judgeContacts } from "./uncertainty.js";
import { lineGap } from "./contacts.js";
import { rectGap, circleRectGap } from "./plane.js";
import { requireFiniteDrawing } from "./finite-domain.js";

/** Heading contacts are advisory and never contribute to the hard count. */
export function headingContacts(
  map: ResolvedMap,
  d: Drawn,
  {
    size,
    margin,
    tolerance,
    measure,
  }: Pick<
    ReturnType<typeof contactInputs>,
    "size" | "margin" | "tolerance" | "measure"
  >,
): LayoutReport["headings"] {
  const headings = headingShapes(map, size, measure);
  requireFiniteDrawing(
    {
      ...d,
      labels: headings.concat(headings.map((h) => ({ ...h, box: h.bounds }))),
    },
    map.viewBox,
  );
  const judge = judgeContacts(d, size, margin, tolerance, headings);
  const out: LayoutReport["headings"] = {
    measurements: headings.map(({ id, provenance }) => ({ id, provenance })),
    headings: [],
    boxes: [],
    labels: [],
    lines: [],
    steps: [],
    clipping: [],
  };
  collectContacts(headings, d, judge, out);
  return out;
}

function collectContacts(
  headings: ReturnType<typeof headingShapes>,
  d: Drawn,
  judge: import("./contacts.js").Judge,
  out: LayoutReport["headings"],
) {
  headings.forEach((h, i) => {
    for (const other of headings.slice(i + 1))
      judge(out.headings, h.id, other.id, rectGap(h.box, other.box));
    for (const node of d.nodes)
      judge(out.boxes, h.id, `node:${node.id}`, rectGap(h.box, node.box));
    for (const label of d.labels)
      judge(out.labels, h.id, `label:${label.id}`, rectGap(h.box, label.box));
    for (const edge of d.edges)
      judge(out.lines, h.id, `line:${edge.id}`, lineGap(edge.lines, h.box));
    for (const step of [...d.steps, ...d.nodeSteps])
      judge(out.steps, h.id, step.id, circleRectGap(step.at, d.radius, h.box));
    const [x, y, w, height] = h.box;
    const [bx, by, bw, bh] = h.bounds;
    const gap = Math.min(x - bx, y - by, bx + bw - x - w, by + bh - y - height);
    // A near boundary is allowed; only ink outside its own box is clipping.
    if (gap < 0) judge(out.clipping, h.id, h.owner, gap);
  });
}
