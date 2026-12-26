import type { FileAst } from "./ast.js";
import { DslModelError } from "./errors.js";
import { flattenScenario } from "./lanes.js";
import { portablePaths } from "./paths.js";
import { parse } from "./parser.js";
import type { Program } from "./program-types.js";
import { validate } from "./validation.js";

export type { Program } from "./program-types.js";
export type { FlatScenario, FlatStep } from "./lanes.js";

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
    throw new DslModelError(`cannot read file ${path}`, undefined, undefined, {
      code: "read-failed",
      file: paths.display(path),
    });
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
  flatten = flattenScenario,
): Program {
  const main = paths.main(path);
  const files: FileAst[] = [];
  loadDeclarations(main, new Set(), files, read, paths);
  const mainAst = files[files.length - 1]!;
  const rules = files.flatMap((file) => file.rules ?? []);
  const looks = files.flatMap((file) => file.looks ?? []);
  const arrows = files.flatMap((file) => file.arrows ?? []);
  const icons = files.flatMap((file) => file.icons ?? []);
  const program: Program = {
    file: mainAst.file,
    ...(rules.length > 0 && { rules }),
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
    scenarios: mainAst.scenarios.map((scenario) => flatten(scenario)),
  };
  validate(program);
  return program;
}

/** Builds a program from source text alone (no `use`). Handy for tests. */
export function programFromSource(source: string, file = "<input>"): Program {
  const ast = parse(source, file);
  if (ast.uses.length > 0) {
    throw new DslModelError(
      "`use` needs a file path",
      ast.uses[0]!.span,
      undefined,
      { code: "missing-part", fix: "load the program with loadProgram" },
    );
  }
  const program: Program = {
    ...ast,
    scenarios: ast.scenarios.map((scenario) => flattenScenario(scenario)),
  };
  validate(program);
  return program;
}
