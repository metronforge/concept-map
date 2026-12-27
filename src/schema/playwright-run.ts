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
};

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
    ]),
    target: z.strictObject({ role: text, label: text }),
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
  events: z.array(event),
});
export type RunFile = z.infer<typeof runFile>;
export type RunEvent = z.infer<typeof event>;
export type RequestSample = z.infer<typeof requestSample>;
export type RequestTarget = z.infer<typeof requestTarget>;

export function eventTime(event: RunEvent) {
  return event.start + (event.action === "see" ? event.duration : 0);
}
