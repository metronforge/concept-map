import { warningLine, type HintWarning } from "../hint-warnings.js";
import { DslModelError } from "../errors.js";
import type { Span } from "../ast.js";
import {
  type DslError,
  type ErrorContext,
  errorMessages,
  diagnosticDetails,
  isDslError,
  relatedErrors,
} from "../errors.js";

type Location = ErrorContext & { path?: string };

function point(span?: Span) {
  return {
    line: Math.max(0, (span?.line ?? 1) - 1),
    character: Math.max(0, (span?.column ?? 1) - 1),
  };
}

function diagnostic(error: DslError, fix = error.fix) {
  const { span, scenario, step, path } = error.data as Location;
  const { message, end } = diagnosticDetails(error);
  return {
    range: { start: point(span), end: point(end ?? span) },
    severity: 1,
    source: "concept-map",
    code: error.code,
    message,
    data: { kind: error.kind, fix, scenario, step, path },
  };
}

/** Shared output for a check invocation. Successful files get an empty entry. */
export class CheckOutput {
  private readonly files = new Map<string, ReturnType<typeof diagnostic>[]>();

  constructor(readonly json: boolean) {}

  file(file: string) {
    if (!this.files.has(file)) this.files.set(file, []);
  }

  line(message: string) {
    if (!this.json) console.log(message);
  }

  error(file: string, error: DslError, fix?: string) {
    if (!this.json) {
      for (const line of errorMessages(error))
        this.line(line.startsWith("      ") ? line : `FAIL  ${line}`);
      return;
    }
    for (const item of relatedErrors(error)) {
      const name =
        (item.data as Location).span?.file ??
        diagnosticDetails(item).file ??
        file;
      this.file(name);
      this.files
        .get(name)!
        .push(diagnostic(item, item === error ? (fix ?? item.fix) : item.fix));
    }
  }

  warning(file: string, warning: HintWarning & { code?: "map-too-large" }) {
    if (!this.json) {
      this.line(warningLine(file, warning));
      return;
    }
    const name = warning.span?.file ?? file;
    this.file(name);
    const error = new DslModelError(warning.message, warning.span, undefined, {
      code: warning.code ?? "hint-not-followed",
    });
    const item = diagnostic(error);
    this.files.get(name)!.push({
      ...item,
      severity: 2,
      data: { ...item.data, path: warning.path },
    });
  }

  passes(file: string, work: () => void) {
    try {
      work();
      return true;
    } catch (error) {
      if (!isDslError(error)) throw error;
      this.error(file, error);
      return false;
    }
  }

  finish() {
    if (this.json)
      console.log(
        JSON.stringify(
          Array.from(this.files, ([file, diagnostics]) => ({
            file,
            diagnostics,
          })),
          null,
          2,
        ),
      );
  }
}
