#!/usr/bin/env node
import {
  check,
  compile,
  format,
  preview,
  printMap,
  run,
  watch,
} from "./cli/commands.js";
import { DslError } from "./errors.js";

const USAGE = `Usage:
  concept-map check <file.cmp>...              parse, validate and run every scenario
  concept-map fmt [--check] <file.cmp>...      format files or list those that would change
  concept-map compile <file.cmp>               print the program as JSON
  concept-map run <file.cmp> [--scenario NAME] print scenario traces as JSON
  concept-map map <file.cmp>                   print a concept-map source map (format 3)
  concept-map preview <file.cmp> [-o OUT.html] write a laid-out page with the player
  concept-map watch <file.cmp> [--port N]      serve a live preview that rebuilds on save`;

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  const [file, flag, value] = rest;
  try {
    if (file !== undefined) {
      switch (command) {
        case "check":
          return check(rest);
        case "fmt": {
          const checkOnly = file === "--check";
          const files = checkOnly ? rest.slice(1) : rest;
          if (!files.length || files.some((path) => path.startsWith("--")))
            break;
          return format(files, checkOnly);
        }
        case "compile":
          return compile(file);
        case "map":
          return printMap(file);
        case "preview":
          return await preview(file, flag, value);
        case "watch":
          return watch(file, flag, value);
        case "run":
          return run(file, flag, value);
      }
    }
  } catch (error) {
    if (error instanceof DslError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
  console.error(USAGE);
  return 2;
}

process.exitCode = await main(process.argv.slice(2));
