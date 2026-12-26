import type { Span } from "./ast.js";
import type { ErrorCode } from "./error-codes.js";

/** Options for constructing a language diagnostic. @beta @experimental */
export type DslErrorOptions = {
  code: ErrorCode;
  fix?: string;
  end?: Span;
  file?: string;
};
const diagnostics = new WeakMap<
  DslError,
  { message: string; end?: Span; file?: string }
>();

export function diagnosticDetails(error: DslError) {
  return diagnostics.get(error) ?? { message: error.message };
}

const dslError = Symbol.for("@metronforge/concept-map.DslError");

/** Base class for every error the language reports.
 * @beta
 * @experimental
 */
export class DslError<K extends string = string, D = unknown> extends Error {
  /** Stable identifier for this kind of mistake. */
  readonly code: ErrorCode;
  /** Advice shown separately from the message when the edit is known. */
  readonly fix?: string;

  /** Further errors of the same file that do not follow from this one. */
  others?: readonly DslError[];

  constructor(
    readonly kind: K,
    readonly data: D,
    message: string,
    details?: DslErrorOptions,
    context?: ErrorContext,
  ) {
    super(context ? diagnostic(message, context) : message);
    this.code = details?.code ?? "invalid-value";
    if (details?.fix !== undefined) this.fix = details.fix;
    diagnostics.set(this, { message, end: details?.end, file: details?.file });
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
  constructor(message: string, span: Span, details?: DslErrorOptions) {
    const data = { span };
    super("syntax", data, message, details, data);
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
    details?: DslErrorOptions,
  ) {
    const data = { span, ...context };
    super("model", data, message, details, data);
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
    details?: DslErrorOptions,
  ) {
    const data = { scenario, step, span };
    super("scenario", data, message, details, data);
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
  const all = relatedErrors(error);
  const lines = all
    .slice(0, SHOWN)
    .flatMap(({ message, fix }) =>
      fix === undefined ? [message] : [message, `      fix: ${fix}`],
    );
  if (all.length > SHOWN) lines.push(`and ${all.length - SHOWN} more errors`);
  return lines;
}

export function relatedErrors(error: DslError): DslError[] {
  return [error, ...(error.others ?? [])];
}
