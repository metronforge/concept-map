import * as z from "zod/mini";
import { Id, Point } from "./primitives.js";
const strength = z._default(z.enum(["preferred", "required"]), "preferred");
/** Stated distances are exact on the 1/64 layout grid (ADR 0025). */
const Gap = z.number().check(z.gte(0), z.lte(1_000_000), z.multipleOf(1 / 64));
const Axis = z.enum(["x", "y"]);
/** Position k of n parts between two centres; n is kept small and exact. */
const Fraction = z
  .tuple([z.int().check(z.gte(1)), z.int().check(z.gte(2), z.lte(64))])
  .check(z.refine(([k, n]) => k < n));
const Axes = z._default(
  z.array(Axis).check(
    z.minLength(1),
    z.maxLength(2),
    z.refine((axes) => new Set(axes).size === axes.length),
  ),
  ["x", "y"],
);
/** Optional author intent, retained as metadata when geometry is supplied. */
export const LayoutHints = z.optional(
  z.strictObject({
    routing: z.optional(z.literal("right-angled")),
    hints: z._default(
      z.array(
        z.union([
          z.strictObject({ kind: z.literal("free"), edge: Id, strength }),
          z.strictObject({
            kind: z.literal("sameRank"),
            nodes: z.array(Id).check(z.minLength(2)),
            strength,
          }),
          z.strictObject({
            kind: z.literal("pin"),
            node: Id,
            at: Point,
            strength,
          }),
          z.strictObject({
            kind: z.literal("side"),
            edge: Id,
            end: z.enum(["from", "to"]),
            side: z.enum(["top", "right", "bottom", "left"]),
            strength,
          }),
          z.strictObject({
            kind: z.literal("relation"),
            node: Id,
            side: z.enum(["right", "left", "above", "below"]),
            of: Id,
            gap: z.optional(Gap),
            exact: z._default(z.boolean(), false),
            strength,
          }),
          z.strictObject({
            kind: z.literal("align"),
            nodes: z.array(Id).check(z.minLength(2)),
            same: Axis,
            anchor: z._default(z.enum(["centre", "start", "end"]), "centre"),
            strength,
          }),
          z.strictObject({
            kind: z.literal("between"),
            node: Id,
            of: z.tuple([Id, Id]),
            at: z._default(Fraction, [1, 2]),
            axes: Axes,
            strength,
          }),
          z.strictObject({
            kind: z.literal("equalSpacing"),
            nodes: z.array(Id).check(z.minLength(3)),
            axis: Axis,
            strength,
          }),
        ]),
      ),
      [],
    ),
  }),
);
