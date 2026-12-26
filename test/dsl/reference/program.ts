import type { FileAst } from "../../../src/dsl/ast.js";
import { DslModelError } from "../../../src/dsl/errors.js";
import { flattenScenario } from "../../../src/dsl/lanes.js";
import { portablePaths } from "../../../src/dsl/paths.js";
import { parse } from "./parser.js";
import type { Program } from "../../../src/dsl/program-types.js";
import { validate } from "../../../src/dsl/validation.js";

export type { Program } from "../../../src/dsl/program-types.js";
export type { FlatScenario, FlatStep } from "../../../src/dsl/lanes.js";

type ReadFile = (path: string) => string;

export interface FilePaths {
  main(path: string): string;
  imported(from: string, specifier: string): string;
  display(path: string): string;
}

function loadDeclarations(
  path: string,
  seen: Set<string>,
  into: FileAst[],
  read: ReadFile,
  paths: FilePaths,
): void {
  if (seen.has(path)) return;
  seen.add(path);
  let source: string;
  try {
    source = read(path);
  } catch {
    throw new DslModelError(`cannot read file ${path}`);
  }
  const ast = parse(source, paths.display(path));
  for (const use of ast.uses) {
    loadDeclarations(paths.imported(path, use.path), seen, into, read, paths);
  }
  into.push(ast);
}

/** Loads a file with everything it uses, and checks that the model fits together.
 * @beta
 * @experimental
 */
export function loadProgram(
  path: string,
  read: (path: string) => string,
): Program {
  return loadWithPaths(path, read, portablePaths);
}

export function loadWithPaths(
  path: string,
  read: ReadFile,
  paths: FilePaths,
): Program {
  const main = paths.main(path);
  const files: FileAst[] = [];
  loadDeclarations(main, new Set(), files, read, paths);
  const mainAst = files[files.length - 1]!;
  const looks = files.flatMap((file) => file.looks ?? []);
  const arrows = files.flatMap((file) => file.arrows ?? []);
  const icons = files.flatMap((file) => file.icons ?? []);
  const program: Program = {
    file: mainAst.file,
    ...(arrows.length > 0 && { arrows }),
    ...(looks.length > 0 && { looks }),
    ...(icons.length > 0 && { icons }),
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
