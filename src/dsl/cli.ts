#!/usr/bin/env node
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { isDslError } from "./errors.js";

const USAGE = `Usage:
  concept-map check <file.cmp>...              parse, validate and run every scenario
  concept-map check --all-orders <file.cmp>...  verify parallel orders
  concept-map fmt [--check] <file.cmp>...      format files or list those that would change
  concept-map compile <file.cmp>               print the program as JSON
  concept-map run <file.cmp> [--scenario NAME] print scenario traces as JSON
  concept-map map <file.cmp>                   print a concept-map source map (format 3)
  concept-map preview <file.cmp> [-o OUT.html] write a laid-out page with the player
  concept-map watch <file.cmp> [--port N]      serve a live preview that rebuilds on save`;

function missingPeer(command: string | undefined): string | undefined {
  const peers = ["chevrotain"];
  if (command === "preview" || command === "watch")
    peers.push("@dagrejs/dagre");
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
  const cli = await import("./cli/commands.js");
  switch (command) {
    case "check":
      return rest.includes("--all-orders")
        ? (await import("./cli/all-orders-command.js")).checkAllOrders(rest)
        : cli.check(rest);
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
  const missing = missingPeer(command);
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
    console.error(error.message);
    return 1;
  }
  console.error(USAGE);
  return 2;
}

process.exitCode = await main(process.argv.slice(2));
