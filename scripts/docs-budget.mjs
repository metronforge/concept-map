// Documentation must not outgrow the code it describes. Each budget counts
// the lines of the tracked files it covers. A budget rises only with the
// author's approval, written in the pull request; prefer replacing an
// outdated text to adding a new one.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const budgets = [
  {
    name: "docs without evidence",
    covers: (file) =>
      file.startsWith("docs/") && !file.startsWith("docs/evidence/"),
    // Measured 5716 lines on 11 Dec 2026, after removing outdated documents.
    // +165 for the proposed record on comparing drawings (20 Dec 2026);
    // needs the author's approval in its pull request.
    limit: 6045,
  },
  {
    name: "docs/evidence",
    covers: (file) => file.startsWith("docs/evidence/"),
    // Measured 10007 lines on 11 Dec 2026: the quality baseline the tests
    // read, the recorded sketch scores and the summaries the docs link to.
    limit: 10300,
  },
];

// Pictures are not counted: their size says nothing about reading time.
const files = execFileSync("git", ["ls-files", "docs"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => file && !/\.(gif|png|jpe?g|webp)$/.test(file));
const lines = (file) => readFileSync(file, "utf8").split("\n").length - 1;
let failed = false;
for (const { name, covers, limit } of budgets) {
  const total = files.filter(covers).reduce((sum, f) => sum + lines(f), 0);
  if (total > limit) {
    console.error(`${name}: ${total} lines exceed the budget of ${limit}`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log("Documentation budgets pass");
