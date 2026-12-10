import type { SourceMap } from "../../schema.js";
import type { CompiledSource } from "../shadow/compile.js";

export function originalFrame(
  compilation: CompiledSource,
  ids: readonly string[],
) {
  const { measurement, model, scope } = compilation;
  return (
    model === scope.model &&
    model.measurement === measurement.label &&
    model.space.frame === "source-leading-edges" &&
    scope.branch.kind === "true" &&
    scope.selection.kind === "true" &&
    scope.domain.space === model.space &&
    scope.domain.kind === "grid" &&
    scope.domain.step.numerator === 1n &&
    scope.domain.step.denominator === 1n &&
    model.space.coordinates.length === ids.length * 2 &&
    model.space.coordinates.every(
      ({ id, unit }, i) =>
        unit === "layout-tick" &&
        id === JSON.stringify([ids[Math.floor(i / 2)], i % 2 ? "y" : "x"]),
    )
  );
}

export function correspondsFrame(
  compilation: CompiledSource,
  source: SourceMap,
  ids: readonly string[],
) {
  return (
    originalFrame(compilation, ids) &&
    Object.keys(source.lanes).length === 0 &&
    ids.length === Object.keys(source.nodes).length &&
    ids.every((id) => Object.hasOwn(source.nodes, id))
  );
}
