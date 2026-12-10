import type { SourceMap } from "../../schema.js";
import { sourceApplication, type SourceApplication } from "./application.js";
import { statedHints } from "../hints.js";
import { createModel, type Model } from "../math/ledger.js";
import { createScope, originalDomain, type Scope } from "../math/scope.js";
import { coordinateSpace } from "../math/values.js";
import { hintRows, rowCount, unsupportedPaths, type Row } from "./rows.js";
import { declaredLaneRows, laneGroupId } from "./lane-rows.js";
import { sourceOfMeasurement, type MeasuredRevision } from "./snapshot.js";
import type { ShadowStorage } from "./work.js";

export { laneGroupId } from "./lane-rows.js";

export type UnsupportedSource = Readonly<{
  kind: "unsupported";
  paths: readonly string[];
}>;

export interface CompiledSource {
  readonly kind: "compiled";
  readonly measurement: MeasuredRevision;
  readonly model: Model;
  readonly scope: Scope;
  readonly preferred: readonly string[];
  readonly applications: readonly SourceApplication[];
}

const q = (numerator: bigint) => ({ numerator, denominator: 1n });
const slot = (id: string, axis: string) => JSON.stringify([id, axis]);

export function sourceOccurrence(
  path: string,
  item: Row,
  i: number,
  indices: ReadonlyMap<string, number>,
) {
  const coefficients = Array.from({ length: indices.size }, () => 0n);
  for (const [id, weight] of item.terms) {
    const at = indices.get(slot(id, item.axis));
    if (at === undefined) throw new TypeError("Unmeasured constraint member");
    coefficients[at]! += weight;
  }
  return {
    id: `${path}#${i}`,
    origin: `${path}:${item.axis}:${item.role}`,
    row: {
      relation: item.relation,
      coefficients: coefficients.map(q),
      bound: q(item.bound),
    },
  };
}

function fixedCoordinates(measured: MeasuredRevision) {
  return measured.nodes.flatMap(({ id }) =>
    ["x", "y"].map((axis) => ({ id: slot(id, axis), unit: "layout-tick" })),
  );
}

function group(id: string, rows: readonly { id: string }[]) {
  return {
    id,
    formula: {
      kind: "and",
      children: rows.map((row) => ({ kind: "atom", occurrence: row.id })),
    },
  };
}

function compileHints(
  map: SourceMap,
  sizes: ReadonlyMap<string, readonly [number, number]>,
  indices: ReadonlyMap<string, number>,
  owner: ShadowStorage,
) {
  const groups = [];
  const occurrences = [];
  const preferred: string[] = [];
  const applications: SourceApplication[] = [];
  for (const hint of statedHints(map)) {
    if (hint.strength !== "required") {
      preferred.push(hint.path);
    } else if (hint.kind === "free" || hint.kind === "side") {
      applications.push(sourceApplication(map, hint, owner));
    } else {
      owner.reserve(rowCount(hint) * (indices.size * 2 + 7) + 2);
      const rows = hintRows(map, hint, sizes).map((item, i) =>
        sourceOccurrence(hint.path, item, i, indices),
      );
      for (const row of rows) occurrences.push(row);
      groups.push(group(hint.path, rows));
    }
  }
  return {
    groups,
    occurrences,
    preferred: Object.freeze(preferred),
    applications: Object.freeze(applications),
  };
}

function compileGroups(
  map: SourceMap,
  measured: MeasuredRevision,
  owner: ShadowStorage,
) {
  const sizes = new Map(
    measured.nodes.map(({ id, attachment }) => [id, attachment]),
  );
  const coordinates = fixedCoordinates(measured);
  const indices = new Map(coordinates.map(({ id }, i) => [id, i]));
  const { groups, occurrences, preferred, applications } = compileHints(
    map,
    sizes,
    indices,
    owner,
  );
  if (Object.keys(map.lanes).length) {
    const rows = declaredLaneRows(map, sizes, coordinates.length, owner).map(
      (item, i) => sourceOccurrence(laneGroupId, item, i, indices),
    );
    for (const row of rows) occurrences.push(row);
    groups.push(group(laneGroupId, rows));
  }
  return {
    coordinates,
    groups,
    occurrences,
    preferred,
    applications,
  };
}

function requireUncompiled(measurement: MeasuredRevision): SourceMap {
  const source = sourceOfMeasurement(measurement);
  if (unsupportedPaths(source, false).length > 0)
    throw new TypeError("Required source facts exceed the shadow envelope");
  if (compiled.has(measurement))
    throw new TypeError("Measurement already has a model");
  return source;
}

const compiled = new WeakSet<MeasuredRevision>();
const issued = new WeakSet<CompiledSource>();

export function compileMeasuredSource(
  measurement: MeasuredRevision,
  owner: ShadowStorage,
): CompiledSource {
  const source = requireUncompiled(measurement);
  owner.reserve(
    measurement.nodes.length * 4 + 5 + (source.layout?.hints.length ?? 0),
  );
  const { coordinates, groups, occurrences, preferred, applications } =
    compileGroups(source, measurement, owner);
  const space = coordinateSpace({
    id: measurement.label,
    frame: "source-leading-edges",
    coordinates,
  });
  const model = createModel({
    revisionLabel: measurement.label,
    measurement: measurement.label,
    space,
    groups,
    occurrences,
  });
  const scope = createScope(
    model,
    originalDomain(space, { kind: "grid", step: q(1n) }),
  );
  const result = Object.freeze({
    kind: "compiled",
    measurement,
    model,
    scope,
    preferred,
    applications,
  } as const);
  compiled.add(measurement);
  issued.add(result);
  return result;
}

/** Identity of the sole model compiled for an issued measured revision. */
export function requireCompiledSource(compilation: CompiledSource): void {
  if (!issued.has(compilation))
    throw new TypeError("Unissued measured source compilation");
}
