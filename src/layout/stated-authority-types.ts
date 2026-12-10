import type { CheckedClaim } from "./math/proof-receipt.js";
import type { Scope } from "./math/scope.js";
import type { StatedInput } from "./relations/stated-types.js";
import type { MeasuredPlacement } from "./shadow/request.js";
import type { PreparedSelection } from "./shadow/selection.js";
import type { LayoutResult } from "./types.js";

export interface StatedSourceAuthority extends MeasuredPlacement {
  readonly request: MeasuredPlacement;
  /** Borrow only while this measured placement request is live. */
  readonly selections: () => readonly PreparedSelection[] | undefined;
  readonly admitsDrawing: (boxes: LayoutResult["nodes"]) => boolean;
  readonly reuse: (proposal: LayoutResult) => boolean;
  readonly membership: (
    scope: Scope,
    boxes: LayoutResult["nodes"],
  ) => CheckedClaim | undefined;
  readonly projection: (
    scope?: Scope,
  ) => NonNullable<StatedInput["sourceRows"]>;
  readonly conditionalAxis: NonNullable<StatedInput["conditionalAxis"]>;
  readonly acceptWinning: NonNullable<StatedInput["acceptWinning"]>;
  readonly exclusion: (
    boxes: LayoutResult["nodes"],
  ) => StatedInput["verifySourceExclusion"];
}
