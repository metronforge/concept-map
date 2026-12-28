import * as z from "zod/mini";
import { draftRules } from "./playwright-rules.js";

const name = z.string().check(z.refine((value) => Boolean(value.trim())));
const status = z.string().check(z.regex(/^[1-5](?:[0-9]{2}|xx)(?![\s\S])/));
const result = z
  .string()
  .check(z.regex(/^(?:outcome [A-Za-z_][A-Za-z_0-9]*|refused)(?![\s\S])/));

export const replayLinks = z.strictObject({
  ...draftRules.shape,
  steps: z.optional(
    z.record(
      name,
      z.strictObject({
        events: z.array(name).check(z.minLength(1)),
        call: name,
        status: z.optional(z.record(status, result)),
      }),
    ),
  ),
});
export type ReplayLinks = z.infer<typeof replayLinks>;
