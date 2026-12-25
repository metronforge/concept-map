import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import type {
  DefineDecl,
  EntityDecl,
  FileAst,
  InstanceDecl,
  OpDecl,
  PlaceDecl,
  ValueDecl,
} from "./ast.js";
import { DslModelError } from "./errors.js";
import { flattenScenario, type FlatScenario } from "./lanes.js";
import { parse } from "./parser.js";
import { validate } from "./validation.js";

export type { FlatScenario, FlatStep } from "./lanes.js";

/**
 * A loaded program: every declaration reachable through `use`, plus the
 * scenarios of the main file. This is the JSON intermediate representation.
 */
export interface Program {
  readonly file: string;
  readonly values: readonly ValueDecl[];
  readonly entities: readonly EntityDecl[];
  readonly defines: readonly DefineDecl[];
  readonly ops: readonly OpDecl[];
  readonly instances: readonly InstanceDecl[];
  readonly places: readonly PlaceDecl[];
  readonly scenarios: readonly FlatScenario[];
}

function loadDeclarations(
  path: string,
  seen: Set<string>,
  into: FileAst[],
): void {
  if (seen.has(path)) return;
  seen.add(path);
  let source: string;
  try {
    source = readFileSync(path, "utf8");
  } catch {
    throw new DslModelError(`cannot read file ${path}`);
  }
  const shown = relative(process.cwd(), path);
  const ast = parse(source, shown && !shown.startsWith("..") ? shown : path);
  for (const use of ast.uses) {
    loadDeclarations(resolve(dirname(path), use.path), seen, into);
  }
  into.push(ast);
}

/** Loads a file with everything it uses, and checks that the model fits together. */
export function loadProgram(path: string): Program {
  const main = resolve(path);
  const files: FileAst[] = [];
  loadDeclarations(main, new Set(), files);
  const mainAst = files[files.length - 1]!;
  const shown = relative(process.cwd(), main);
  const program: Program = {
    file: shown && !shown.startsWith("..") ? shown : main,
    values: files.flatMap((f) => f.values),
    entities: files.flatMap((f) => f.entities),
    defines: files.flatMap((f) => f.defines),
    ops: files.flatMap((f) => f.ops),
    instances: files.flatMap((f) => f.instances),
    places: files.flatMap((f) => f.places),
    // Only the main file's scenarios: `use` imports declarations.
    scenarios: mainAst.scenarios.map(flattenScenario),
  };
  validate(program);
  return program;
}

/** Builds a program from source text alone (no `use`). Handy for tests. */
export function programFromSource(source: string, file = "<input>"): Program {
  const ast = parse(source, file);
  if (ast.uses.length > 0) {
    throw new DslModelError(
      "`use` needs a file path; load the program with loadProgram",
      ast.uses[0]!.span,
    );
  }
  const program: Program = {
    ...ast,
    scenarios: ast.scenarios.map(flattenScenario),
  };
  validate(program);
  return program;
}
