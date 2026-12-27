import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  FullConfig,
  Reporter,
  TestCase,
  TestResult,
} from "@playwright/test/reporter";
import { recordedRun } from "./recorded-run.js";

export { recordRequests } from "./fixture.js";

/** Options for the Playwright reporter.
 * @experimental
 */
export interface ReporterOptions {
  outputDir?: string;
}

const minimum = "1.63.0";

function supportsMetadata(version: string) {
  const [major, minor, patch] = version.split(".").map(Number);
  return (
    major > 1 || (major === 1 && (minor > 63 || (minor === 63 && patch >= 0)))
  );
}

function slug(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 55) || "unnamed"
  );
}

function writeAttempt(folder: string, stem: string, body: string) {
  for (let index = 1; ; index++) {
    const suffix = index === 1 ? "" : `-${index}`;
    try {
      writeFileSync(join(folder, stem + suffix + ".json"), body, {
        flag: "wx",
      });
      return;
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !("code" in error) ||
        error.code !== "EEXIST"
      )
        throw error;
    }
  }
}

/** Writes a versioned, redacted run file for each Playwright attempt.
 * @experimental
 */
// eslint-disable-next-line no-restricted-syntax -- Playwright loads the reporter as a default export.
export default class PlaywrightReporter implements Reporter {
  private readonly outputDir: string;
  private ready = false;
  private failed = false;

  constructor(options: ReporterOptions = {}) {
    this.outputDir = options.outputDir ?? "concept-map-runs";
  }

  onBegin(config: FullConfig): void {
    if (!supportsMetadata(config.version ?? "")) {
      this.failed = true;
      console.error(
        `concept-map: Playwright ${minimum} or later is required for reporter step metadata.`,
      );
      return;
    }
    try {
      mkdirSync(this.outputDir, { recursive: true });
      this.ready = true;
    } catch {
      this.failed = true;
      console.error("concept-map: could not create the Playwright run folder.");
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    if (!this.ready) return;
    const project = slug(test.parent.project()?.name || "default");
    const stem = `${project}-${slug(test.title)}-attempt-${result.retry + 1}`;
    try {
      const body = JSON.stringify(recordedRun(test.title, result), null, 2);
      writeAttempt(this.outputDir, stem, body + "\n");
    } catch {
      this.failed = true;
      console.error(
        "concept-map: could not write a redacted Playwright run file.",
      );
    }
  }

  async onEnd(): Promise<{ status: "failed" } | undefined> {
    if (this.failed) return { status: "failed" };
  }

  printsToStdio(): boolean {
    return false;
  }
}
