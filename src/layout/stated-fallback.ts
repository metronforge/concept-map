import type { SourceMap } from "../schema.js";
import type { RelationHint, Route } from "./relation-selection.js";
import { selectRelations } from "./relation-selection.js";
import { routeSides } from "./route-sides.js";
import type { StatedInput } from "./relations/stated-solve.js";
import { sameRankHolds } from "./stages/hints.js";
import { statedRelationVerdict } from "./stages/relation-check.js";
import { StatedRelationsError } from "./stated-errors.js";
import type { LayoutResult } from "./types.js";
import type { CrossingRefusal } from "./same-rank-outcome.js";

type CheckPreferences = (
  result: LayoutResult,
  accepted: readonly RelationHint[],
) => readonly string[];

export function fallbackPreferences(source: SourceMap): CheckPreferences {
  const axis = source.direction === "right" ? 0 : 1;
  return (result, accepted) => {
    const selected = accepted.filter(
      ({ strength }) => strength === "preferred",
    );
    if (!selected.length) return [];
    const drawn = {
      nodes: Object.fromEntries(
        Object.entries(result.nodes).map(([id, box]) => [id, { box }]),
      ),
    };
    return selected.flatMap((hint) => {
      const holds =
        hint.kind === "sameRank"
          ? sameRankHolds(hint.nodes, drawn, axis)
          : statedRelationVerdict(hint, source, drawn).holds;
      return holds ? [] : [hint.path];
    });
  };
}

export function routeStatedFallback(
  source: SourceMap,
  input: StatedInput,
  hints: RelationHint[],
  route: Route,
) {
  return routeRelations(
    input,
    hints,
    route,
    fallbackPreferences(source),
    (arrow) => {
      const edge = source.edges[arrow];
      return edge ? [edge.from, edge.to] : undefined;
    },
  );
}

/** The fallback may offer geometry. Its local retries and drops issue no
 * mathematical evidence or changes to the measured source model. */
export function routeRelations(
  input: StatedInput,
  hints: RelationHint[],
  route: Route,
  checkPreferences?: CheckPreferences,
  ends?: (arrow: string) => readonly [string, string] | undefined,
) {
  const selection = selectRelations(input, hints);
  const unsupported = selection.unsupported;
  for (;;) {
    const { accepted, boxes } = selection;
    const preferences = accepted.filter(
      ({ strength }) => strength === "preferred",
    );
    const { result, conflicts, crossing, addsHardDefects } = route(
      boxes,
      preferences.length > 0,
    );
    const safe = conflicts?.length === 0;
    const failed = safe ? (checkPreferences?.(result, accepted) ?? []) : [];
    if (safe && !failed.length) return { result, unsupported, preferences };
    const hint = selection.rollback();
    if (!hint) {
      const refused = {
        boxes,
        conflicts: crossing?.conflicts ?? conflicts ?? [],
        crossing,
      };
      return {
        result: rescue(input, accepted, route, refused, !failed.length && ends),
        unsupported,
        preferences: [],
      };
    }
    unsupported.push(
      droppedHint(hint, failed, conflicts, { crossing, addsHardDefects }),
    );
  }
}

function droppedHint(
  hint: RelationHint,
  failed: readonly string[],
  conflicts: readonly string[] | null,
  refusal: CrossingRefusal,
) {
  return {
    ...hint,
    reason: failed.length ? ("undecided" as const) : ("unsupported" as const),
    message: failed.length
      ? "the proposed drawing did not honour the selected preferences"
      : refusalMessage(refusal),
    conflicts: failed.length ? failed : (conflicts ?? []),
    crossing: refusal.crossing,
  };
}

function refusalMessage(refusal: CrossingRefusal) {
  if (refusal.addsHardDefects) return "it would add hard defects";
  return refusal.crossing
    ? "rerouting would add crossings"
    : "arrows could not be routed";
}

// Required hints placed but an arrow blocked: choose the sides of the boxes
// across it jointly over both axes before refusing.
function rescue(
  input: StatedInput,
  accepted: readonly RelationHint[],
  route: Route,
  refused: Parameters<typeof routeSides>[3] & CrossingRefusal,
  ends:
    | false
    | undefined
    | ((arrow: string) => readonly [string, string] | undefined),
) {
  const rescued = ends
    ? routeSides(input, accepted, route, refused, ends)
    : undefined;
  if (rescued) return rescued;
  throw new StatedRelationsError({
    status: "routing",
    paths: accepted.map((h) => h.path),
    arrows: refused.conflicts,
    message: refused.crossing
      ? "rerouting would add crossings"
      : `arrows could not be routed: ${refused.conflicts}`,
  });
}
