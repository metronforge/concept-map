/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { flattenScenario } from "../lanes.js";
import { loadWithPaths, type Program } from "../program.js";

/** A JSON map has no process to run; everything else is read as .cmp text. */
export const isMapFile = (file: string) => file.endsWith(".json");

export function loadProgram(path: string, retainOrder?: true): Program {
  return loadWithPaths(
    path,
    (file) => readFileSync(file, "utf8"),
    {
      main: resolve,
      imported: (from, specifier) => resolve(dirname(from), specifier),
      display: (file) => {
        const shown = relative(process.cwd(), file);
        return shown && !shown.startsWith("..") ? shown : file;
      },
    },
    retainOrder ? (scenario) => flattenScenario(scenario, true) : undefined,
  );
}
