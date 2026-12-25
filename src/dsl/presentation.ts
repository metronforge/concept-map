import { icons as builtIns } from "../schema/icons.js";
import { Icons } from "../schema/kinds.js";
import type { SourceMap } from "../schema.js";
import type { ArrowDecl, ShowPath, Span } from "./ast.js";
import { DslModelError } from "./errors.js";
import type { Program } from "./program-types.js";

type Appearance = NonNullable<SourceMap["kinds"]>[string];
type Shape = "box" | "rounded" | "circle" | "diamond";

function uniqueInFile(
  seen: Set<string>,
  name: string,
  kind: string,
  span: Span,
) {
  const key = JSON.stringify([span.file, name]);
  if (seen.has(key))
    throw new DslModelError(`duplicate ${kind} "${name}"`, span);
  seen.add(key);
}

function shapeOf(name: string | undefined, span: Span): Shape | undefined {
  if (name === undefined) return;
  if (
    name === "box" ||
    name === "rounded" ||
    name === "circle" ||
    name === "diamond"
  )
    return name;
  throw new DslModelError(`unknown shape "${name}"`, span);
}

export function appearance(program: Program) {
  const own = new Map<string, { path: string }>();
  const iconNames = new Set<string>();
  for (const { id, path, span } of program.icons ?? []) {
    uniqueInFile(iconNames, id, "icon", span);
    if (!Icons.safeParse({ [id]: { path } }).success)
      throw new DslModelError(`invalid outline or name for icon "${id}"`, span);
    own.set(id, { path });
  }
  const kinds = new Map<string, Appearance>();
  const lookNames = new Set<string>();
  for (const { entity, icon, shape, color, span } of program.looks ?? []) {
    uniqueInFile(lookNames, entity, "look for", span);
    if (!program.entities.some((item) => item.name === entity))
      throw new DslModelError(`look: unknown entity "${entity}"`, span);
    if (icon !== undefined && !own.has(icon) && !Object.hasOwn(builtIns, icon))
      throw new DslModelError(`unknown icon "${icon}"`, span);
    if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color))
      throw new DslModelError(`invalid color "${color}"`, span);
    const outline = shapeOf(shape, span);
    kinds.set(entity, {
      label: entity,
      ...(icon && { icon }),
      ...(outline && { shape: outline }),
      ...(color && { color }),
    });
  }
  const used = new Set(Array.from(kinds.values(), (kind) => kind.icon));
  const icons = Object.fromEntries(
    Array.from(own).filter(([id]) => used.has(id)),
  );
  return {
    ...(kinds.size && { kinds: Object.fromEntries(kinds) }),
    ...(Object.keys(icons).length && { icons }),
  };
}

export function propertyType(
  program: Program,
  instance: string,
  property: string,
) {
  const type = program.instances.find((item) => item.name === instance)?.type;
  const entity = program.entities.find((item) => item.name === type);
  return entity?.properties.find((item) => item.name === property)?.type;
}

export function validateShow(program: Program, paths: readonly ShowPath[]) {
  const seen = new Set<string>();
  for (const { names, span } of paths) {
    const path = names.join(".");
    const type = propertyType(program, names[0]!, names[1] ?? "");
    if (
      names.length > 2 &&
      type?.kind === "named" &&
      program.entities.some((item) => item.name === type.name)
    )
      throw new DslModelError(`show path "${path}" goes through a link`, span);
    if (!type || names.length !== 2)
      throw new DslModelError(`show: unknown property "${path}"`, span);
    if (seen.has(path))
      throw new DslModelError(`show: repeated path "${path}"`, span);
    seen.add(path);
  }
}

type EdgeKind = NonNullable<SourceMap["edgeKinds"]>[string];

function arrowRow({ label, line, color, span }: ArrowDecl): EdgeKind {
  if (
    line !== undefined &&
    line !== "solid" &&
    line !== "dashed" &&
    line !== "dotted"
  )
    throw new DslModelError(`unknown line "${line}"`, span);
  if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color))
    throw new DslModelError(`invalid color "${color}"`, span);
  return { label, ...(line && { line }), ...(color && { color }) };
}

export function arrowStyles(program: Program) {
  const kinds = new Map<string, EdgeKind>();
  if (!program.arrows) return kinds;
  const seen = new Set<string>();
  for (const decl of program.arrows) {
    const { op, outcome, span } = decl;
    const operation = program.ops.find((item) => item.name === op);
    if (!operation) throw new DslModelError(`unknown operation "${op}"`, span);
    if (outcome && !operation.outcomes.some((item) => item.name === outcome))
      throw new DslModelError(`${op} has no outcome "${outcome}"`, span);
    const target = outcome ? `${op} / ${outcome}` : op;
    uniqueInFile(seen, target, "arrow for", span);
    kinds.set(target, arrowRow(decl));
  }
  return kinds;
}
