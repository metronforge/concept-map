/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { loadWithPaths, type Program } from "../program.js";

export function loadProgram(path: string): Program {
  return loadWithPaths(path, (file) => readFileSync(file, "utf8"), {
    main: resolve,
    imported: (from, specifier) => resolve(dirname(from), specifier),
    display: (file) => {
      const shown = relative(process.cwd(), file);
      return shown && !shown.startsWith("..") ? shown : file;
    },
  });
}
