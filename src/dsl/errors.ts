import type { Span } from "./ast.js";

const dslError = Symbol.for("@metronforge/concept-map.DslError");

/** Base class for every error the language reports.
 * @beta
 * @experimental
 */
export class DslError<K extends string = string, D = unknown> extends Error {
  /** Further errors of the same file that do not follow from this one. */
  others?: readonly DslError[];

  constructor(
    readonly kind: K,
    readonly data: D,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
    Object.defineProperty(this, dslError, { value: true });
  }
}

/** @beta @experimental */
export interface ErrorContext {
  readonly span?: Span;
  readonly scenario?: string;
  readonly step?: string;
}

function diagnostic(
  message: string,
  { span, scenario, step }: ErrorContext,
): string {
  const where = span ? `${span.file}:${span.line}:${span.column}: ` : "";
  if (scenario === undefined) return where + message;
  const action = step === undefined ? "" : `, step "${step}"`;
  return `${where}scenario "${scenario}"${action}: ${message}`;
}

/** The text is not a valid .cmp file.
 * @beta
 * @experimental
 */
export class DslSyntaxError extends DslError<
  "syntax",
  { readonly span: Span }
> {
  constructor(message: string, span: Span) {
    const data = { span };
    super("syntax", data, diagnostic(message, data));
  }
}

/** The file parses, but its declarations do not fit together.
 * @beta
 * @experimental
 */
export class DslModelError extends DslError<"model", ErrorContext> {
  constructor(
    message: string,
    span?: Span,
    context?: { scenario: string; step?: string },
  ) {
    const data = { span, ...context };
    super("model", data, diagnostic(message, data));
  }
}

/** A scenario cannot be executed against the model.
 * @beta
 * @experimental
 */
export class DslScenarioError extends DslError<
  "scenario",
  { readonly scenario: string; readonly step?: string; readonly span?: Span }
> {
  constructor(
    scenario: string,
    step: string | undefined,
    message: string,
    span?: Span,
  ) {
    const data = { scenario, step, span };
    super("scenario", data, diagnostic(message, data));
  }
}

/** Recognises language errors from another copy of the package.
 * @beta
 * @experimental
 */
export function isDslError(error: unknown): error is DslError {
  return (
    typeof error === "object" &&
    error !== null &&
    dslError in error &&
    error[dslError] === true
  );
}

const SHOWN = 20;

/** The messages of an error and of the others found with it. */
export function errorMessages(error: DslError): string[] {
  const all = [error, ...(error.others ?? [])].map(({ message }) => message);
  if (all.length <= SHOWN) return all;
  return [...all.slice(0, SHOWN), `and ${all.length - SHOWN} more errors`];
}
