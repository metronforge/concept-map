import { icons as builtIns } from "../schema/icons.js";
import { Icons } from "../schema/kinds.js";
import type { SourceMap } from "../schema.js";
import type { ArrowDecl, LookDecl, Span } from "./ast.js";
import { suggest } from "./suggestions.js";
import { DslModelError } from "./errors.js";
import type { Program } from "./program-types.js";

type Appearance = NonNullable<SourceMap["kinds"]>[string];
const shapes = ["box", "rounded", "circle", "diamond"] as const;
const lines = ["solid", "dashed", "dotted"] as const;

function uniqueInFile(
  seen: Set<string>,
  name: string,
  kind: string,
  span: Span,
) {
  const key = JSON.stringify([span.file, name]);
  if (seen.has(key))
    throw new DslModelError(`duplicate ${kind} "${name}"`, span, undefined, {
      code: "duplicate-declaration",
    });
  seen.add(key);
}

function shapeOf(name: string | undefined, span: Span) {
  if (name === undefined) return;
  const shape = shapes.find((value) => value === name);
  if (shape) return shape;
  throw new DslModelError(`unknown shape "${name}"`, span, undefined, {
    code: "invalid-appearance",
    fix: suggest(name, shapes),
  });
}

function buildLook(
  program: Program,
  { entity, icon, shape, color, span }: LookDecl,
  own: ReadonlyMap<string, unknown>,
): Appearance {
  if (!program.entities.some((item) => item.name === entity))
    throw new DslModelError(
      `look: unknown entity "${entity}"`,
      span,
      undefined,
      {
        code: "unknown-type",
        fix: suggest(
          entity,
          program.entities.map(({ name }) => name),
        ),
      },
    );
  if (icon !== undefined && !own.has(icon) && !Object.hasOwn(builtIns, icon))
    throw new DslModelError(`unknown icon "${icon}"`, span, undefined, {
      code: "invalid-appearance",
      fix:
        suggest(icon, [...own.keys(), ...Object.keys(builtIns)]) ??
        `use ${Object.keys(builtIns).join(", ")}, or declare your own with icon NAME "path"`,
    });
  if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color))
    throw new DslModelError(`invalid color "${color}"`, span, undefined, {
      code: "invalid-appearance",
    });
  const outline = shapeOf(shape, span);
  return {
    label: entity,
    ...(icon && { icon }),
    ...(outline && { shape: outline }),
    ...(color && { color }),
  };
}

export function appearance(program: Program) {
  const own = new Map<string, { path: string }>();
  const iconNames = new Set<string>();
  for (const { id, path, span } of program.icons ?? []) {
    uniqueInFile(iconNames, id, "icon", span);
    if (!Icons.safeParse({ [id]: { path } }).success)
      throw new DslModelError(
        `invalid outline or name for icon "${id}"`,
        span,
        undefined,
        { code: "invalid-appearance" },
      );
    own.set(id, { path });
  }
  const kinds = new Map<string, Appearance>();
  const lookNames = new Set<string>();
  for (const look of program.looks ?? []) {
    uniqueInFile(lookNames, look.entity, "look for", look.span);
    kinds.set(look.entity, buildLook(program, look, own));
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

type EdgeKind = NonNullable<SourceMap["edgeKinds"]>[string];

function arrowRow({ label, line, color, span }: ArrowDecl): EdgeKind {
  const pattern = lines.find((value) => value === line);
  if (line !== undefined && pattern === undefined)
    throw new DslModelError(`unknown line "${line}"`, span, undefined, {
      code: "invalid-appearance",
      fix: suggest(line, lines),
    });
  if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color))
    throw new DslModelError(`invalid color "${color}"`, span, undefined, {
      code: "invalid-appearance",
    });
  return { label, ...(pattern && { line: pattern }), ...(color && { color }) };
}

/** The reader sees the label of an arrow, or the name of its operation. */
export function operationLabel(program: Program, op: string) {
  const style = arrowStyles(program).get(op);
  return style && !style.line && !style.color ? style.label : op;
}

export function arrowStyles(program: Program) {
  const kinds = new Map<string, EdgeKind>();
  if (!program.arrows) return kinds;
  const seen = new Set<string>();
  for (const decl of program.arrows) {
    const { op, outcome, span } = decl;
    const operation = program.ops.find((item) => item.name === op);
    if (!operation)
      throw new DslModelError(`unknown operation "${op}"`, span, undefined, {
        code: "unknown-operation",
        fix: suggest(
          op,
          program.ops.map(({ name }) => name),
        ),
      });
    if (outcome && !operation.outcomes.some((item) => item.name === outcome))
      throw new DslModelError(
        `${op} has no outcome "${outcome}"`,
        span,
        undefined,
        {
          code: "unknown-outcome",
          fix: suggest(
            outcome,
            operation.outcomes.map(({ name }) => name),
          ),
        },
      );
    const target = outcome ? `${op} / ${outcome}` : op;
    uniqueInFile(seen, target, "arrow for", span);
    kinds.set(target, arrowRow(decl));
  }
  return kinds;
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
