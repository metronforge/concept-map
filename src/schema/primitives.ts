import * as z from "zod/mini";
z.config(z.locales.en());
export const Id = z.string().check(z.regex(/^[A-Za-z][A-Za-z0-9_-]*$/));
export const VariableName = z
  .string()
  .check(z.regex(/^[A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z][A-Za-z0-9_-]*)*$/));
export const Point = z.tuple([z.number(), z.number()]);
export const Box = z.tuple([
  z.number(),
  z.number(),
  z.number().check(z.gt(0)),
  z.number().check(z.gt(0)),
]);
export const ViewBox = z.union([
  z.tuple([z.number().check(z.gt(0)), z.number().check(z.gt(0))]),
  Box,
]);
export const Layer = Id;
export const ids = () => z._default(z.array(Id), []);
export const record = <T extends z.core.$ZodType>(value: T) =>
  z.record(Id, value);
export const Display = z.strictObject({
  counterLabel: z._default(z.boolean(), true),
  edges: z._default(z.enum(["progressive", "all"]), "progressive"),
  edgeBadges: z._default(z.boolean(), true),
  nodeBadges: z._default(z.boolean(), false),
  log: z._default(z.enum(["incremental", "cumulative"]), "incremental"),
});
export const Lane = z.strictObject({ label: z.string(), layer: Layer });
export const Node = z.strictObject({
  kind: z.optional(Id),
  label: z.string(),
  layer: Layer,
  lane: z.optional(Id),
  tag: z.optional(z.string()),
  mono: z.optional(z.boolean()),
  fail: z.optional(z.boolean()),
  custom: z.optional(z.boolean()),
});
export const Edge = z.strictObject({
  kind: z.optional(Id),
  from: Id,
  to: Id,
  label: z.optional(z.string()),
  dashed: z.optional(z.boolean()),
});
export const Frame = z.strictObject({ label: z.string(), showWith: ids() });
export const RepeatBadge = z.strictObject({ edge: Id, step: Id });
/** One simple value of a variable, or a short list of them. */
const Scalar = z.union([z.number(), z.string(), z.boolean()]);
const VariableValue = z.union([Scalar, z.array(Scalar).check(z.maxLength(12))]);
export const Hop = z.strictObject({
  node: Id,
  step: Id,
  log: z._default(z.array(z.string()), []),
  edge: z.optional(Id),
  reverse: z.optional(z.boolean()),
  fail: z.optional(z.boolean()),
  /** Variables this hop changes, with their values after it. */
  set: z.optional(z.record(VariableName, VariableValue)),
});
export interface Leaves<
  T extends z.core.$ZodType,
  S extends z.core.$ZodType,
  D extends z.core.$ZodType,
> {
  text: T;
  source: S;
  deeper: D;
}
