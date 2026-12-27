import * as z from "zod/mini";
import type { Expr } from "../../src/dsl/ast.js";
import type { FlatScenario, Program } from "../../src/dsl/program.js";

const Identifier = z
  .string()
  .check(z.regex(/^[A-Za-z_][A-Za-z0-9_]*$/), z.meta({ id: "Identifier" }));
const Span = z
  .strictObject({
    file: z.string(),
    line: z.int().check(z.gte(1)),
    column: z.int().check(z.gte(1)),
  })
  .check(z.meta({ id: "Span" }));

const TypeRef = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("number") }),
    z.strictObject({ kind: z.literal("boolean") }),
    z.strictObject({ kind: z.literal("text") }),
    z.strictObject({
      kind: z.literal("named"),
      name: Identifier,
      optional: z.boolean(),
    }),
    z.strictObject({ kind: z.literal("set"), of: Identifier }),
  ])
  .check(z.meta({ id: "TypeRef" }));

const ValueDef = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("number"),
    min: z.optional(z.number()),
    max: z.optional(z.number()),
    unit: z.optional(z.string()),
  }),
  z.strictObject({ kind: z.literal("boolean") }),
  z.strictObject({ kind: z.literal("text") }),
  z.strictObject({
    kind: z.literal("enum"),
    members: z.array(Identifier).check(z.minLength(1)),
  }),
]);

const BinaryOp = z.enum([
  "or",
  "and",
  "==",
  "!=",
  "<",
  "<=",
  ">",
  ">=",
  "in",
  "+",
  "-",
  "*",
  "/",
]);
const Expression: z.ZodMiniType<Expr> = z
  .lazy(() =>
    z.discriminatedUnion("kind", [
      z.strictObject({
        kind: z.literal("number"),
        value: z.number(),
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("string"),
        value: z.string(),
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("boolean"),
        value: z.boolean(),
        text: z.string(),
      }),
      z.strictObject({ kind: z.literal("none"), text: z.string() }),
      z.strictObject({
        kind: z.literal("name"),
        name: Identifier,
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("member"),
        object: Expression,
        property: Identifier,
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("call"),
        callee: Identifier,
        args: z.array(Expression),
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("set"),
        items: z.array(Expression),
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("unary"),
        op: z.enum(["not", "-"]),
        operand: Expression,
        text: z.string(),
      }),
      z.strictObject({
        kind: z.literal("binary"),
        op: BinaryOp,
        left: Expression,
        right: Expression,
        text: z.string(),
      }),
    ]),
  )
  .check(z.meta({ id: "Expr" }));

const Property = z.strictObject({
  name: Identifier,
  type: TypeRef,
  default: z.optional(Expression),
});
const Param = z
  .strictObject({ name: Identifier, type: TypeRef })
  .check(z.meta({ id: "Param" }));
const Assignment = z
  .strictObject({
    target: z.array(Identifier).check(z.minLength(1)),
    value: Expression,
    span: Span,
  })
  .check(z.meta({ id: "Assignment" }));

const Outcome = z.strictObject({
  name: Identifier,
  when: z.optional(Expression),
  effects: z.array(Assignment),
});

const Operation = z.strictObject({
  name: Identifier,
  params: z.array(Param),
  performer: z.optional(Param),
  details: z.optional(z.string()),
  requires: z.array(Expression),
  effects: z.array(Assignment),
  outcomes: z.array(Outcome),
  span: Span,
});

const Place = z.strictObject({
  subject: Identifier,
  relation: z.enum(["right-of", "left-of", "above", "below"]),
  reference: Identifier,
  span: Span,
});

const Step = z.strictObject({
  kind: z.literal("step"),
  label: z.string(),
  op: Identifier,
  args: z.array(Expression),
  by: z.optional(Identifier),
  outcome: z.optional(Identifier),
  refused: z.optional(z.literal(true)),
  actual: z.optional(z.string()),
  note: z.optional(z.string()),
  after: z.optional(z.array(z.string()).check(z.minLength(1))),
  span: Span,
  lane: z.optional(Identifier),
});

// When a lane waits, the loader retains the lane boundaries and indexes the flat steps.
const Order: z.ZodMiniType<NonNullable<FlatScenario["order"]>> = z
  .lazy(() =>
    z.array(
      z.union([
        z.int().check(z.gte(0)),
        z.strictObject({ lanes: z.array(Order).check(z.minLength(1)) }),
      ]),
    ),
  )
  .check(z.meta({ id: "Order" }));

const End = z.strictObject({
  label: z.string(),
  conditions: z.array(Expression),
  span: Span,
});
const Scenario = z.strictObject({
  name: z.string(),
  view: z.optional(Identifier),
  viewOf: z.optional(z.array(Identifier)),
  show: z.optional(
    z.array(z.strictObject({ names: z.array(Identifier), span: Span })),
  ),
  start: z.array(Assignment),
  steps: z.array(Step),
  order: z.optional(Order),
  ends: z.array(End),
  span: Span,
});

/** The JSON emitted by compile, with imports resolved and repeats expanded. */
export const ProgramSchema = z.strictObject({
  file: z.string(),
  rules: z.optional(
    z.array(z.strictObject({ name: Identifier, body: Expression, span: Span })),
  ),
  arrows: z.optional(
    z.array(
      z.strictObject({
        op: Identifier,
        outcome: z.optional(Identifier),
        label: z.string(),
        line: z.optional(Identifier),
        color: z.optional(z.string()),
        span: Span,
      }),
    ),
  ),
  looks: z.optional(
    z.array(
      z.strictObject({
        entity: Identifier,
        icon: z.optional(Identifier),
        shape: z.optional(Identifier),
        color: z.optional(z.string()),
        span: Span,
      }),
    ),
  ),
  icons: z.optional(
    z.array(z.strictObject({ id: Identifier, path: z.string(), span: Span })),
  ),
  // Only programFromSource retains the parser's empty import list.
  uses: z.optional(z.array(z.never()).check(z.maxLength(0))),
  values: z.array(
    z.strictObject({ name: Identifier, def: ValueDef, span: Span }),
  ),
  entities: z.array(
    z.strictObject({
      name: Identifier,
      properties: z.array(Property),
      span: Span,
    }),
  ),
  defines: z.array(
    z.strictObject({
      name: Identifier,
      params: z.array(Param),
      body: Expression,
      span: Span,
    }),
  ),
  ops: z.array(Operation),
  instances: z.array(
    z.strictObject({
      name: Identifier,
      type: Identifier,
      label: z.optional(z.string()),
      span: Span,
    }),
  ),
  places: z.array(Place),
  scenarios: z.array(Scenario),
}) satisfies z.ZodMiniType<Program>;
