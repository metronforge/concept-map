// Run the fast unit suite and fail when it takes longer than the budget.
import { spawnSync } from "node:child_process";
// 75 s until the planned test review; CI runners alone vary from 36 to 61 s.
const BUDGET_SECONDS = Number(process.env.UNIT_TEST_BUDGET_SECONDS ?? 75);
const start = Date.now();
const run = spawnSync("npx", ["vitest", "run"], { stdio: "inherit" });
const seconds = (Date.now() - start) / 1000;
if (run.status !== 0) process.exit(run.status ?? 1);
console.log(`unit suite: ${seconds.toFixed(1)} s (budget ${BUDGET_SECONDS} s)`);
if (seconds > BUDGET_SECONDS) {
  console.error(
    `The unit suite took ${seconds.toFixed(1)} s. Move the slowest files to *.slow.test.ts.`,
  );
  process.exit(1);
}
