import { lstatSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import type { RunFile } from "../../../schema/playwright-run.js";
import { checkedEvents, orderedEvents } from "./events.js";
import { missingGroup } from "./groups.js";
import { drawSteps, overlaps } from "./process.js";
import { visibleSteps, type StateStep } from "./states.js";

interface Entry {
  file: string;
  run: RunFile;
}
type Drawing = Entry & { steps: StateStep[] };

function plan(runs: Entry[], rules: DraftRules) {
  // Names and hides can match anywhere. A group has to fit within one run.
  const { visible, keys } = checkedEvents(
    runs.flatMap((row) => row.run.events),
    rules,
  );
  const keep = new Set(visible);
  const matched = new Set<string>();
  const drawings = runs.flatMap(({ file, run }) => {
    const events = orderedEvents(run.events.filter((e) => keep.has(e)));
    const steps = visibleSteps(events, rules, keys, matched);
    return steps.length ? [{ file, run, steps }] : [];
  });
  for (const [title, group] of Object.entries(rules.groups ?? {}))
    if (!matched.has(title)) missingGroup(title, group.events, visible, keys);
  return drawings;
}

function protect(drawings: Drawing[]) {
  const existing = drawings.filter((row) =>
    lstatSync(row.file, { throwIfNoEntry: false }),
  );
  const n = existing.length;
  if (!n) return;
  const first = existing[0]!.file;
  throw new Error(
    n === 1
      ? `1 draft already exists: ${first}. Use --force to replace it.`
      : `${n} drafts already exist, such as ${first}. Use --force to replace them.`,
  );
}

function report(drawings: Drawing[], total: number, bad: number) {
  const empty = total - drawings.length - bad;
  drawings.sort((a, b) => b.steps.length - a.steps.length);
  const width = String(drawings[0]?.steps.length).length;
  for (const { steps, file, run } of drawings) {
    const n = steps.length;
    const info = [run.status !== "passed" && run.status, overlaps(steps).text]
      .filter(Boolean)
      .join(", ");
    const title = run.title.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ");
    console.log(
      `${String(n).padStart(width)} step${n === 1 ? " " : "s"}  ${file}  ${title}${info ? "  (" + info + ")" : ""}`,
    );
  }
  console.log(
    `Drew ${drawings.length} of ${total} run${total === 1 ? "" : "s"}.` +
      (empty
        ? ` ${empty} ${empty === 1 ? "has" : "have"} nothing to draw.`
        : "") +
      (bad ? ` ${bad} could not be read.` : ""),
  );
}

export function draftFolder(
  input: string,
  output: string,
  rules: DraftRules,
  read: (file: string) => RunFile,
  force?: boolean,
) {
  const files = readdirSync(input, { withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith(".json"))
    .map((f) => f.name)
    .sort();
  if (!files.length) throw new Error(`No run files in ${input}.`);
  const runs: Entry[] = [];
  for (const name of files) {
    const path = join(input, name);
    try {
      runs.push({
        file: join(output, name.slice(0, -5) + ".cmp"),
        run: read(path),
      });
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      console.error(
        "FAIL  " + ("code" in error ? path + ": " : "") + error.message,
      );
    }
  }
  const drawings = plan(runs, rules);
  if (!force) protect(drawings);
  mkdirSync(output, { recursive: true });
  for (const { file, run, steps } of drawings)
    writeFileSync(file, drawSteps(run, steps), { flag: force ? "w" : "wx" });
  const bad = files.length - runs.length;
  report(drawings, files.length, bad);
  return bad ? 1 : 0;
}
