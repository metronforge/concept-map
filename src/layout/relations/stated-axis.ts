import type { MixedResult } from "./mixed-result.js";
import type { Rational } from "./rational.js";
import { mixedInput } from "./mixed-input.js";
import { classifyMixed } from "./mixed-classify.js";
import { nearbyMixedGrid } from "./mixed-grid.js";
import { axisModel, ORIGIN } from "./stated-model.js";
import type { AxisModel, ModelOptions } from "./stated-model.js";
import { supportOf } from "./stated-support.js";
import type { StatedInput, StatedOutcome } from "./stated-types.js";
import { sourceCertificate } from "./stated-proof-source.js";
import type { StatedRelation } from "../problem.js";

type Failure = Exclude<StatedOutcome, { status: "placed" }>;
type AxisOutcome =
  { status: "placed"; positions: Map<string, number> } | Failure;
type Contradictory = Extract<MixedResult, { status: "contradictory" }>;
type Solved = Contradictory | { status: "feasible"; point: Rational[] };
export interface AxisSearch {
  accepted: readonly StatedRelation[];
  options: ModelOptions & { released: Set<string>; deferred: Set<string> };
  subjects: readonly string[];
  /** The first axis may leave separations to the second. */
  deferrable: boolean;
}

/** One checked grid point is enough to place: no second point and no
 * classification of the whole set. Contradictions keep the solver's proof. */
const solve = (input: StatedInput, model: AxisModel): Solved | null => {
  const { graph, rows } = mixedInput(model.system, model.rows);
  const result = classifyMixed(graph, rows, input.maxRows ?? 20_000);
  if (!result) return null;
  if (result.status === "contradictory") return result;
  const seeds = result.status === "determined" ? [result.point] : result.values;
  for (const seed of seeds) {
    const point = nearbyMixedGrid(graph, rows, seed, input.maxNodes ?? 2_000);
    if (point) return { status: "feasible", point };
  }
  return null;
};

function positions(
  model: AxisModel,
  result: Extract<Solved, { status: "feasible" }>,
  released: ReadonlySet<string>,
): Map<string, number> {
  const point = result.point;
  const moved = new Map<string, number>();
  model.system.variables.forEach(({ id }, k) => {
    if (id === ORIGIN || !released.has(id)) return;
    const { numerator, denominator } = point[k];
    moved.set(id, Number(numerator) / Number(denominator) / 64);
  });
  return moved;
}

function branch(
  model: AxisModel,
  result: Contradictory,
  axis: "x" | "y",
): Failure {
  const support = supportOf(model, result.proof);
  return {
    status: "branch",
    axis,
    paths: [...new Set(support.map((r) => r.path))],
    preferenceConflict:
      support.every((r) => r.origin !== "engine") &&
      support.some((r) => r.strength === "preferred"),
  };
}

/** Without conditional rows, a remaining contradiction belongs to the map. */
function classify(
  search: AxisSearch,
  model: AxisModel,
  result: Contradictory,
): Failure {
  const axis = search.options.axis;
  const pure = axisModel({ ...search.options, engine: false });
  if (typeof pure === "string")
    return { status: "undecided", axis, reason: pure };
  const exact = solve(search.options.input, pure);
  if (!exact)
    return {
      status: "undecided",
      axis,
      reason: "no checked source grid placement found",
    };
  if (exact.status === "feasible") return branch(model, result, axis);
  const support = supportOf(pure, exact.proof);
  return {
    status: "contradiction",
    paths: [...new Set(support.map((r) => r.path))],
    certificate: sourceCertificate(
      search.options.input,
      search.accepted,
      axis,
      support,
    ),
  };
}

/** Free what a certificate names: the subject anchor first, then (on the
 * first axis) separations the other axis can take over. */
function relax(
  search: AxisSearch,
  model: AxisModel,
  result: Contradictory,
): boolean {
  const { released, deferred } = search.options;
  const priority = (id: string) => {
    const k = search.subjects.indexOf(id);
    return k < 0 ? search.subjects.length : k;
  };
  const support = supportOf(model, result.proof);
  const anchors = support
    .filter((r) => r.id.startsWith("engine:"))
    .map((r) => r.id.slice("engine:".length))
    .sort((a, b) => priority(a) - priority(b));
  if (anchors.length) {
    released.add(anchors[0]);
    return true;
  }
  const separations = support.filter((r) => r.id.startsWith("separation:"));
  if (!search.deferrable || !separations.length) return false;
  for (const r of separations) deferred.add(r.id);
  return true;
}

/** No certificate names a culprit: free the next subject, as a fraction
 * between fixed boxes may have a grid point once one of them moves. */
function freeNextSubject(search: AxisSearch): boolean {
  const { input, released } = search.options;
  const next = search.subjects.find(
    (id) => !released.has(id) && !input.pins.some((p) => p.node === id),
  );
  if (next === undefined) return false;
  released.add(next);
  return true;
}

// Offsets in ticks tried when holding a released box near its engine place.
const OFFSETS = [0].concat(
  ...Array.from({ length: 17 }, (_, k) => [2 ** k, -(2 ** k)]),
);

/** Hold each released box at the nearest tried offset from its engine
 * coordinate that keeps the axis feasible, so moved boxes stay close to the
 * engine drawing and the result does not depend on the solver's choice. */
function settle(search: AxisSearch): Map<string, number> | null {
  const { input, released } = search.options;
  const offsets = new Map<string, number>();
  const order = [...released].sort(
    (a, b) => search.subjects.indexOf(b) - search.subjects.indexOf(a),
  );
  let last: { model: AxisModel; result: Solved } | null = null;
  for (const id of order)
    for (const d of OFFSETS) {
      offsets.set(id, d);
      const model = axisModel({ ...search.options, offsets });
      const result = typeof model === "string" ? null : solve(input, model);
      if (
        result &&
        result.status !== "contradictory" &&
        typeof model !== "string"
      ) {
        last = { model, result };
        break;
      }
      offsets.delete(id);
    }
  if (!last || last.result.status === "contradictory") return null;
  return positions(last.model, last.result, released);
}

/** Release engine rows a certificate names until the axis is feasible. */
export function solveAxis(search: AxisSearch): AxisOutcome {
  const { axis, input } = search.options;
  for (;;) {
    const model = axisModel(search.options);
    if (typeof model === "string")
      return { status: "undecided", axis, reason: model };
    const result = solve(input, model);
    if (!result) {
      if (freeNextSubject(search)) continue;
      return {
        status: "undecided",
        axis,
        reason: "no checked grid placement found",
      };
    }
    if (result.status !== "contradictory")
      return {
        status: "placed",
        positions:
          settle(search) ?? positions(model, result, search.options.released),
      };
    if (!relax(search, model, result)) return classify(search, model, result);
  }
}
