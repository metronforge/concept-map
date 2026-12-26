import type { ResolvedMap, SourceMap } from "../../schema.js";
import { fontTableMeasurer } from "../measure.js";
import type { Measurer } from "../ports.js";
import { checkThresholds } from "../stages/contact-inputs.js";
import { lineContacts } from "../stages/contacts.js";
import { drawnLines } from "../stages/drawn.js";
import { judgeContacts } from "../stages/uncertainty.js";
import { atWidth, drawingSize } from "../width.js";
import {
  narrowWidthEm,
  optionalWork,
  type DrawingOptions,
  type layoutWork,
} from "../work.js";

type Work = DrawingOptions & Pick<ReturnType<typeof layoutWork>, "check">;

export async function chosenRouting(
  source: SourceMap,
  drawing: ResolvedMap,
  placer: string,
  measure: Measurer,
  work: Work,
) {
  if (source.layout?.routing !== "right-angled") return drawing;
  const { rightAngledDrawing } = await import("./right-angled.js");
  return rightAngledDrawing(
    source,
    drawing,
    placer,
    measure,
    optionalWork(work),
  );
}

export async function repairFinishedRoutes(
  source: SourceMap,
  map: ResolvedMap,
  measure: Measurer,
  work: Work,
) {
  if (!Object.keys(map.edges).length) return map;
  const narrow = work[narrowWidthEm];
  const base = narrow === undefined ? measure : fontTableMeasurer;
  const display = atWidth(base, map, narrow ?? work.widthEm);
  const options = { textSize: drawingSize(display), measureLabel: base };
  const affected = obstructedArrows(map, options.textSize);
  if (!affected.size) return map;
  const { repairObstructedArrows } = await import("./repair-obstructions.js");
  return repairObstructedArrows(source, map, affected, display, options, work);
}

function obstructedArrows(map: ResolvedMap, textSize: number) {
  const { size, margin, tolerance } = checkThresholds({ textSize });
  const judge = judgeContacts({ labels: [] }, size, margin, tolerance);
  return new Set(
    lineContacts(drawnLines(map), judge).flatMap(({ b, band }) =>
      band === "defect" ? [b.slice("line:".length)] : [],
    ),
  );
}
