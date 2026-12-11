/** What a contradiction on one axis lets the search change next: release
 * a held box, reverse an engine separation, or leave it to the other axis. */
import type { AxisModel, ModelOptions } from "./stated-model.js";
import type { StatedRelation } from "../problem.js";
import type { MixedPlacement } from "../math/state-place.js";
import { supportOf, deferChoices } from "./stated-support.js";

export interface AxisSearch {
  accepted: readonly StatedRelation[];
  options: ModelOptions & { released: Set<string>; deferred: Set<string> };
  subjects: readonly string[];
  /** The first axis may leave separations to the second. */
  deferrable: boolean;
}

type Contradictory = Exclude<MixedPlacement, { status: "feasible" }>;

/** The engine-order id of a separation that may have been reversed. */
function engineOrder(id: string, deferred: ReadonlySet<string>): string {
  const [, first, second] = id.split(":");
  const swapped = `separation:${second}:${first}`;
  return deferred.has(`reverse:${swapped}`) ? swapped : id;
}

/** Reverse the first engine separation the rows contradict before leaving
 * any separation to the other axis: the pair stays apart on this axis. */
function reverseOne(
  support: ReturnType<typeof supportOf>,
  deferred: Set<string>,
): boolean {
  const reverse = support.find(
    (r) =>
      r.id.startsWith("separation:") &&
      !deferred.has(`reverse:${engineOrder(r.id, deferred)}`),
  );
  if (!reverse) return false;
  deferred.add(`reverse:${engineOrder(reverse.id, deferred)}`);
  return true;
}

/** Free what a certificate names: the subject anchor first, then (on the
 * first axis) separations the other axis can take over. */
export function relax(
  search: AxisSearch,
  model: AxisModel,
  result: Contradictory,
): boolean {
  if (result.status === "gridContradictory") return freeNextSubject(search);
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
  if (reverseOne(support, deferred)) return true;
  if (!search.deferrable && dropPinnedOverlap(search, support)) return true;
  return deferChoices(
    support.map((r) =>
      r.id.startsWith("separation:")
        ? { ...r, id: engineOrder(r.id, deferred) }
        : r,
    ),
    deferred,
    search.deferrable,
  );
}

/** Two boxes whose required pins overlap them cannot be kept apart on
 * either axis: on the last axis their engine separation yields, and the
 * drawing checks report the overlap the pins ask for. */
function dropPinnedOverlap(
  search: AxisSearch,
  support: ReturnType<typeof supportOf>,
): boolean {
  const pinned = new Set(search.options.input.pins.map((p) => p.node));
  const rows = support.filter((r) => {
    const [kind, u, v] = r.id.split(":");
    return kind === "separation" && pinned.has(u!) && pinned.has(v!);
  });
  for (const row of rows)
    search.options.deferred.add(engineOrder(row.id, search.options.deferred));
  return rows.length > 0;
}

/** No certificate names a culprit: free the next subject, as a fraction
 * between fixed boxes may have a grid point once one of them moves. */
export function freeNextSubject(search: AxisSearch): boolean {
  const { input, released } = search.options;
  const next = search.subjects.find(
    (id) => !released.has(id) && !input.pins.some((p) => p.node === id),
  );
  if (next === undefined) return false;
  released.add(next);
  return true;
}
