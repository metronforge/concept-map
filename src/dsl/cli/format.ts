/// <reference types="node" />
import { readFileSync, writeFileSync } from "node:fs";
import { DslError, errorMessages } from "../errors.js";
import { parse } from "../parser.js";
import { print } from "../print/index.js";

/** The first line of the source that formatting changes, line end included. */
function firstChange(source: string, formatted: string): number {
  let same = 0;
  while (same < source.length && source[same] === formatted[same]) same++;
  return source.slice(0, same).split(/\r\n|\n|\r/).length;
}

export function format(files: string[], checkOnly: boolean): number {
  let status = 0;
  let needsFormatting = false;
  for (const file of files) {
    try {
      const source = readFileSync(file, "utf8");
      const formatted = print(parse(source, file));
      if (source === formatted) continue;
      if (checkOnly) {
        console.log(`${file}:${firstChange(source, formatted)}`);
        needsFormatting = true;
        status = 1;
      } else {
        writeFileSync(file, formatted);
      }
    } catch (error) {
      if (!(
        error instanceof DslError ||
        (error instanceof Error && "code" in error)
      ))
        throw error;
      for (const line of error instanceof DslError
        ? errorMessages(error)
        : [error.message])
        console.error(line);
      status = 1;
    }
  }
  if (needsFormatting) console.error('run "concept-map fmt" with these files.');
  return status;
}
