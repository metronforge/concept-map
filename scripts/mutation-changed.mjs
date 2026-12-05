import { execFileSync } from "node:child_process";
import { matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import full from "./mutation-full.config.mjs";

/** Select existing tracked critical files without interpreting input as globs. */
export function selectCriticalFiles(changed, tracked) {
  const existing = new Set(tracked);
  return [...new Set(changed)]
    .filter((path) => existing.has(path))
    .filter((path) => full.mutate.some((pattern) => matchesGlob(path, pattern)))
    .sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  const tracked = git("ls-files", "-z").split("\0");
  const [mode, ...args] = process.argv.slice(2);
  let changed;
  if (mode === "diff") {
    changed = git(
      "diff",
      "--name-only",
      "--diff-filter=ACMR",
      "-z",
      ...args,
      "--",
    ).split("\0");
  } else {
    changed = [
      ...new Set(
        args
          .join(" ")
          .split(/[,\s]+/)
          .filter(Boolean),
      ),
    ];
  }
  const selected = selectCriticalFiles(changed, tracked);
  if (mode !== "diff") {
    if (selected.length !== changed.length) {
      throw new Error(
        "Dispatch files must name tracked critical TypeScript files",
      );
    }
  }
  process.stdout.write(JSON.stringify(selected) + "\n");
}
