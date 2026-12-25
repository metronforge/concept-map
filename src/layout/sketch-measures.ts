import { placementHard } from "./stages/visit-contacts.js";
import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import type { SketchMeasures } from "./sketch-choice.js";
import { sketchReport } from "./sketch-report.js";
import { refineLayout } from "./stages/refine.js";
import { atWidth } from "./width.js";
import { resolvedBends } from "./sketch-bends.js";
import { rankTick } from "./relations/sketch-ranks.js";

/** Measure the actual reserved drawing, without resolving or routing it again.
 * Each candidate uses its own final width and fresh checker measurements.
 * Pin distance is the sum after removing a common translation, as in the
 * existing sketch pass. With no width pass, raw is also the final drawing. */
export function measureSketch(
  source: SourceMap,
  resolved: ResolvedMap,
  measurer: Measurer,
  widthEm?: number,
): SketchMeasures {
  const measure = atWidth(measurer, resolved, widthEm);
  const options = { measureLabel: measure };
  const raw = sketchReport(source, resolved, options);
  const final =
    widthEm === undefined
      ? raw
      : sketchReport(source, refineLayout(resolved, measure), options);
  const pins = (source.layout?.hints ?? []).flatMap((hint) =>
    hint.kind === "pin" && hint.strength === "preferred"
      ? [{ at: hint.at, box: resolved.nodes[hint.node].box }]
      : [],
  );
  return {
    rawHard: placementHard(raw),
    refinedHard: placementHard(final),
    rawCrossings: raw.crossings.count,
    refinedCrossings: final.crossings.count,
    ...agreement(pins, source.direction === "right" ? 0 : 1),
    pinDistance: pinDistance(pins),
    bends: resolvedBends(resolved),
  };
}

interface DrawnPin {
  at: readonly number[];
  box: readonly number[];
}

function agreement(pins: DrawnPin[], rankAxis: number) {
  const counts = { withinRank: 0, rank: 0 };
  for (const [i, first] of pins.entries())
    for (const second of pins.slice(i + 1)) {
      const within =
        rankTick(first.at[rankAxis]) === rankTick(second.at[rankAxis]);
      const axis = within ? 1 - rankAxis : rankAxis;
      const hand = Math.sign(first.at[axis] - second.at[axis]);
      const drawn = Math.sign(
        first.box[axis] +
          first.box[axis + 2] / 2 -
          second.box[axis] -
          second.box[axis + 2] / 2,
      );
      if (hand && hand === drawn) counts[within ? "withinRank" : "rank"]++;
    }
  return counts;
}

function pinDistance(pins: DrawnPin[]) {
  if (!pins.length) return 0;
  const offsets = pins.map(({ at, box }) => [
    box[0] + box[2] / 2 - at[0],
    box[1] + box[3] / 2 - at[1],
  ]);
  const meanX = offsets.reduce((sum, [x]) => sum + x, 0) / offsets.length;
  const meanY = offsets.reduce((sum, [, y]) => sum + y, 0) / offsets.length;
  return offsets.reduce(
    (sum, [x, y]) => sum + Math.hypot(x - meanX, y - meanY),
    0,
  );
}
