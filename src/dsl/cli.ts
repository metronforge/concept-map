#!/usr/bin/env node
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { errorMessages, isDslError } from "./errors.js";

const USAGE = `Usage:
  concept-map check [--json] <file.cmp>...              parse, validate and run every scenario
  concept-map check <map.json>...              check the names and the drawing of JSON maps
  concept-map check --drawing [--json] <file.cmp>...  also check the drawing of each process
  concept-map check --coverage [--json] <file.cmp>...  report unshown declarations
  concept-map check --all-orders [--json] <file.cmp>...  verify parallel orders
  concept-map fmt [--check] <file.cmp>...      format files or list those that would change
  concept-map compile <file.cmp>               print the program as JSON
  concept-map run <file.cmp> [--scenario NAME] print scenario traces as JSON
  concept-map map <file.cmp>                   print a concept-map source map (format 3)
  concept-map preview <file.cmp> [-o OUT.html] write a laid-out page with the player
  concept-map watch <file.cmp> [--port N]      serve a live preview that rebuilds on save
  concept-map draft <run.json> [--rules RULES.json] [-o OUT.cmp] [--force] write a process draft
  concept-map draft <folder> -o <folder> [--rules RULES.json] [--force] draft all runs and list the longest first
  concept-map replay <process.cmp> <run.json> [--rules LINKS.json] [--scenario NAME] [-o OUT.cmp] [--force] check a run against a process`;

function missingPeer(
  command: string | undefined,
  args: readonly string[],
): string | undefined {
  const draws =
    command === "preview" ||
    command === "watch" ||
    (command === "check" &&
      args.some((arg) => arg === "--drawing" || arg.endsWith(".json")));
  const peers = draws ? ["@dagrejs/dagre"] : [];
  return peers.find((peer) => {
    try {
      import.meta.resolve(peer);
      return false;
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !("code" in error) ||
        error.code !== "ERR_MODULE_NOT_FOUND"
      )
        throw error;
      return true;
    }
  });
}

async function dispatch(
  command: string,
  rest: string[],
): Promise<number | undefined> {
  const [file, flag, value] = rest;
  if (file === undefined) return;
  if (command === "draft")
    return (await import("./cli/draft/command.js")).draft(rest);
  if (command === "replay")
    return (await import("./cli/replay/command.js")).replay(rest);
  const cli = await import("./cli/commands.js");
  switch (command) {
    case "check":
      return checkCommand(rest);
    case "fmt": {
      const checkOnly = file === "--check";
      const files = checkOnly ? rest.slice(1) : rest;
      if (files.length && !files.some((path) => path.startsWith("--")))
        return cli.format(files, checkOnly);
      return;
    }
    case "compile":
      return cli.compile(file);
    case "map":
      return cli.printMap(file);
    case "preview":
      return cli.preview(file, flag, value);
    case "watch":
      return cli.watch(file, flag, value);
    case "run":
      return cli.run(file, flag, value);
  }
}

async function checkCommand(args: string[]): Promise<number | undefined> {
  const coverage = args.includes("--coverage");
  const allOrders = args.includes("--all-orders");
  const drawing = args.includes("--drawing");
  if ([coverage, allOrders, drawing].filter(Boolean).length > 1) {
    console.error(
      "Usage error: choose one of --coverage, --all-orders and --drawing.",
    );
    return 2;
  }
  if ((coverage || allOrders) && args.some((arg) => arg.endsWith(".json"))) {
    console.error(
      "Usage error: --coverage and --all-orders run a process, so they need a .cmp file.",
    );
    return 2;
  }
  if (coverage) return (await import("./cli/coverage.js")).checkCoverage(args);
  const files = args.filter(
    (arg) => !["--json", "--all-orders", "--drawing"].includes(arg),
  );
  if (!files.length || files.some((file) => file.startsWith("--"))) return;
  const { CheckOutput } = await import("./cli/diagnostics.js");
  const output = new CheckOutput(args.includes("--json"));
  const status = allOrders
    ? (await import("./cli/all-orders-command.js")).checkAllOrders(
        files,
        output,
      )
    : await (await import("./cli/commands.js")).check(files, output, drawing);
  output.finish();
  return status;
}

function peerSpecifier(name: string): string {
  const manifest = readFileSync(
    new URL("../../package.json", import.meta.url),
    "utf8",
  );
  const { peerDependencies } = JSON.parse(manifest) as {
    peerDependencies: Record<string, string>;
  };
  return `${name}@${peerDependencies[name]}`;
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  const missing = missingPeer(command, rest);
  if (missing) {
    console.error(
      `Install ${missing} to use concept-map ${command ?? "DSL"}: npm install ${peerSpecifier(missing)}`,
    );
    return 1;
  }
  try {
    const status = command ? await dispatch(command, rest) : undefined;
    if (status !== undefined) return status;
  } catch (error) {
    if (!isDslError(error)) throw error;
    for (const message of errorMessages(error)) console.error(message);
    return 1;
  }
  console.error(USAGE);
  return 2;
}

process.exitCode = await main(process.argv.slice(2));
