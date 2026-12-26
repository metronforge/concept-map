import type { ResolvedMap, SourceMap } from "../schema.js";
import type { RelationHint, Route } from "./relation-selection.js";
import { selectRelations } from "./relation-selection.js";
import { routeSides } from "./route-sides.js";
import type { StatedInput } from "./relations/stated-solve.js";
import { sameRankHolds } from "./stages/hints.js";
import { statedRelationVerdict } from "./stages/relation-check.js";
import { StatedRelationsError } from "./stated-errors.js";
import type { LayoutResult } from "./types.js";
import type { CrossingRefusal } from "./same-rank-outcome.js";

import { checkConstraints } from "./stages/constraints.js";

type Incumbent = () => { result: LayoutResult } | { paths: readonly string[] };

/** Repacking may refuse a route even when the prior drawing still meets the
 * original required hints and lanes. Use that drawing only after checking it. */
export function retainIncumbent(
  source: SourceMap,
  resolved: ResolvedMap,
  result: LayoutResult,
): ReturnType<Incumbent> {
  const paths = checkConstraints(source, resolved).flatMap((c) =>
    c.strength === "required" && c.holds === false
      ? [c.kind === "lanes" ? "layout.lanes" : c.path]
      : [],
  );
  return paths.length ? { paths } : { result };
}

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
  incumbent?: Incumbent,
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
    incumbent,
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
  incumbent?: Incumbent,
) {
  const selection = selectRelations(input, hints);
  const unsupported = selection.unsupported;
  for (;;) {
    const { accepted, boxes } = selection;
    const preferences = accepted.filter(
      ({ strength }) => strength === "preferred",
    );
    const attempt = route(boxes, preferences.length > 0);
    const { result, conflicts } = attempt;
    const safe = conflicts?.length === 0;
    const failed = safe ? (checkPreferences?.(result, accepted) ?? []) : [];
    if (safe && !failed.length) return { result, unsupported, preferences };
    const hint = selection.rollback();
    if (!hint) {
      const blocked = routeRefusal(boxes, attempt);
      const result = rescue(input, accepted, route, blocked, ends, incumbent);
      return { result, unsupported, preferences: [] };
    }
    unsupported.push(droppedHint(hint, failed, conflicts, attempt));
  }
}

function routeRefusal(
  boxes: LayoutResult["nodes"],
  attempt: ReturnType<Route>,
) {
  return {
    boxes,
    conflicts: attempt.crossing?.conflicts ?? attempt.conflicts ?? [],
    crossing: attempt.crossing,
  };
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
  incumbent?: Incumbent,
) {
  const rescued = ends
    ? routeSides(input, accepted, route, refused, ends)
    : undefined;
  if (rescued) return rescued;
  const retained = incumbent?.();
  if (retained && "result" in retained) return retained.result;
  const paths = [...accepted, ...input.pins].map((h) => h.path);
  throw new StatedRelationsError({
    status: "routing",
    paths: [...new Set([...paths, ...(retained?.paths ?? [])])],
    arrows: refused.conflicts,
    message: refused.crossing
      ? "rerouting would add crossings"
      : `arrows could not be routed: ${refused.conflicts}`,
  });
}
