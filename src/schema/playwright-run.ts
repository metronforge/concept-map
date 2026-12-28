import * as z from "zod/mini";

export function redactSegment(segment: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    return "…";
  }
  const token =
    /^[\p{L}\p{N}_.~=+:\-]{16,}$/u.test(decoded) && /\p{N}/u.test(decoded);
  if (decoded.includes("@") || token || /^[\p{L}\p{N}]{16,}$/u.test(decoded))
    return "…";
  return segment;
}

const path = z.string().check(
  z.regex(/^\/(?!\/)[^?#\\\r\n]*$/),
  z.refine((value) =>
    value.split("/").every((part) => redactSegment(part) === part),
  ),
);
const text = z.string().check(z.minLength(1));
const time = z.number().check(z.gte(0), z.lte(Number.MAX_SAFE_INTEGER / 2));
export const requestTarget = z.strictObject({
  method: z.string().check(z.regex(/^[A-Z][A-Z0-9-]{0,15}$/)),
  path,
  from: z.enum(["page", "test"]),
});
const statusCode = z.int().check(z.gte(100), z.lte(599));

export const requestSample = z.strictObject({
  target: requestTarget,
  started: time,
  duration: time,
  failed: z.boolean(),
  response: z.optional(statusCode),
});

const context = {
  start: time,
  duration: time,
  failed: z.boolean(),
  steps: z.array(text),
  group: z.optional(z.int().check(z.gte(0))),
  /** The event belongs to a hook or fixture before the test body. */
  hook: z.optional(z.literal(true)),
};

/** The assertions of Playwright that a run file can name. */
export const checks = [
  "toBeAttached",
  "toBeChecked",
  "toBeDisabled",
  "toBeEditable",
  "toBeEmpty",
  "toBeEnabled",
  "toBeFocused",
  "toBeHidden",
  "toBeInViewport",
  "toBeVisible",
  "toContainClass",
  "toContainText",
  "toHaveAttribute",
  "toHaveClass",
  "toHaveCount",
  "toHaveCSS",
  "toHaveText",
  "toHaveTitle",
  "toHaveURL",
  "toHaveValue",
  "toHaveValues",
  "toMatchAriaSnapshot",
] as const;
export const propertyName = z
  .string()
  .check(z.regex(/^[A-Za-z0-9_:.-]{1,60}$/));
export const propertyCheck = (is: string) =>
  is === "toHaveCSS" || is === "toHaveAttribute";

const checkText = z.optional(z.string().check(z.regex(/^[^\r\n]{1,80}$/)));
const check = z.strictObject({
  is: z.enum(checks),
  property: z.optional(propertyName),
  not: z.optional(z.literal(true)),
  /** Which of the different values that the run expects of this target. */
  value: z.optional(z.int().check(z.gte(1))),
  /** The expected text, only if the author has asked for it. */
  text: checkText,
  seen: z.optional(z.enum(["opposite", "missing"])),
  seenText: checkText,
});
export type Check = z.infer<typeof check>;
const element = z.strictObject({ role: text, label: text });
const modifier = "(?:Control|Alt|Meta|ControlOrMeta|Shift)";
const namedKey =
  "(?:Enter|Tab|Escape|Backspace|Delete|Insert|Home|End|Space|Page(?:Up|Down)|Arrow(?:Up|Down|Left|Right)|F[1-9][0-9]?)";
/** A named key or a shortcut. A key that types a character stays private. */
export const keyName = z
  .string()
  .check(
    z.regex(
      new RegExp(
        `^(?:(?:${modifier}\\+)*(?:${namedKey}|${modifier})|(?:Shift\\+)?(?:Control|Alt|Meta|ControlOrMeta)\\+(?:Shift\\+)?(?:Key|Digit)?[A-Za-z0-9])$`,
      ),
    ),
  );

const event = z.discriminatedUnion("action", [
  z.strictObject({
    ...context,
    action: z.literal("open"),
    target: z.strictObject({ path }),
  }),
  z.strictObject({
    ...context,
    action: z.enum([
      "fill",
      "click",
      "see",
      "wait",
      "press",
      "check",
      "uncheck",
      "select",
      "hover",
      "focus",
      "type",
      "tap",
      "doubleClick",
      "clear",
      "attach",
      "drag",
      "trigger",
      "reload",
      "goBack",
      "goForward",
    ]),
    target: element,
    check: z.optional(check),
    key: z.optional(keyName),
    onto: z.optional(element),
  }),
  z.strictObject({
    ...context,
    action: z.literal("call"),
    target: requestTarget,
    response: z.optional(statusCode),
  }),
]);
export const runFile = z.strictObject({
  version: z.literal(1),
  title: text,
  status: z.enum(["passed", "failed", "timedOut", "skipped", "interrupted"]),
  pageRequests: z.boolean(),
  /** Gestures that the run file cannot name, such as moving the mouse. */
  unrecorded: z.optional(z.int().check(z.gte(1))),
  events: z.array(event),
});
export type RunFile = z.infer<typeof runFile>;
export type RunEvent = z.infer<typeof event>;
export type RequestSample = z.infer<typeof requestSample>;
export type RequestTarget = z.infer<typeof requestTarget>;

export function eventTime(event: RunEvent) {
  return event.start + (event.action === "see" ? event.duration : 0);
}
