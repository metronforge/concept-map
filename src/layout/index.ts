export { layout } from "./layout.js";
export { layoutNarrow } from "./layout-narrow.js";
export {
  LayoutError,
  LayoutBudgetError,
  isLayoutBudgetError,
  EngineFailedError,
  ResultRejectedError,
  UnsupportedConstraintsError,
  LayoutDefectsError,
  SameRankContradictionError,
  SameRankRoutingError,
  isSameRankContradictionError,
  isSameRankRoutingError,
  isLayoutError,
  isEngineFailedError,
  isResultRejectedError,
  isUnsupportedConstraintsError,
  isLayoutDefectsError,
} from "./errors.js";
export type {
  SameRankHint,
  SameRankContradictionData,
  SameRankRoutingData,
} from "./errors.js";
export {
  StatedRelationsError,
  isStatedRelationsError,
} from "./stated-errors.js";
export type { StatedRelationsData } from "./stated-errors.js";
export type {
  StatedCertificate,
  StatedProofSource,
  CertificateRow,
} from "./relations/stated-solve.js";
export type { Measurer } from "./ports.js";
export { labelsInPanel } from "./stages/presentation.js";
export { refine } from "./stages/refine.js";
export { nodeTextBounds } from "./node-text-variants.js";
export type { NodeTextMeasurer } from "./occupied-extent.js";
export type { ConstraintVerdict, Strength } from "./problem.js";
export type * from "./types.js";
export { fontTableMeasurer } from "./measure.js";
import { validateReferences as validate } from "../schema/references.js";
import { kindReferences } from "../schema/icons.js";
import type { SourceMap, ResolvedMap } from "@metronforge/concept-map";
/** Check references and scenario transitions before layout. */
export const validateReferences: (map: SourceMap | ResolvedMap) => void = (
  map,
) => {
  kindReferences(map, (path, message) => {
    throw new Error(path.join(".") + ": " + message);
  });
  validate(map);
};
export { check } from "./check-report.js";
export { describeDefects } from "./stages/report.js";
export type {
  Band,
  CheckOptions,
  Contact,
  LayoutReport,
} from "./stages/report.js";
export type { NodeOverlap } from "./stages/node-overlaps.js";
export type { SharedSegment } from "./stages/shared-segments.js";
export type { RouteDefect } from "./stages/edge-routes.js";

export { checkNodeText } from "./check-node-text.js";
export type {
  NodeTextVariant,
  NodeTextMeasurement,
  NodeTextOverflow,
} from "./stages/node-text-fit.js";

export type { TextMeasurement } from "./text-measurement.js";
export { checkHeadings, type HeadingFinding } from "./check-headings.js";
export type { Heading } from "./heading-extents.js";
