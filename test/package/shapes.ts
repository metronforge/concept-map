import type { Frame, UiStrings } from "../../dist/index.js";
import type { Badge } from "../../dist/model/frame.js";
import type { StepPanel, AllPanel } from "../../dist/model/panel.js";
import type { defaultStrings } from "../../dist/render/panel.js";
import type {
  LayoutReport,
  StatedCertificate,
  StatedProofSource,
  ConstraintVerdict,
  CertificateRow,
} from "../../dist/layout/index.js";
import type {
  Axis,
  RowOrigin,
} from "../../dist/layout/relations/stated-rows.js";
import type { StatedRelation } from "../../dist/layout/problem.js";
import type { Reading } from "../../dist/layout/stages/reading.js";
import type { recorder } from "../../dist/trace/index.js";
import type { Graph } from "../../dist/trace/graph.js";
import type { Options, Visit } from "../../dist/trace/record.js";
type Both<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Check<T extends true[]> = T;
type Trace = ReturnType<typeof recorder>;
type Relation = Extract<ConstraintVerdict, { kind: StatedRelation["kind"] }>;
export type Contract = Check<
  [
    Both<Frame["badges"][number], Badge>,
    Both<Frame["panel"], StepPanel | AllPanel>,
    Both<UiStrings, typeof defaultStrings>,
    Both<LayoutReport["reading"], Reading>,
    Both<StatedProofSource["hints"][number], StatedRelation>,
    Both<Relation, StatedRelation & { holds: boolean; message: string }>,
    Both<Pick<CertificateRow, keyof RowOrigin>, RowOrigin>,
    Both<StatedCertificate["axis"], Axis>,
    Both<Parameters<typeof recorder>[0], Graph>,
    Both<
      NonNullable<Parameters<Trace["hop"]>[3]>,
      Pick<Visit, "edge" | "reverse" | "fail">
    >,
    Both<Parameters<Trace["scenario"]>[0], Options>,
  ]
>;
