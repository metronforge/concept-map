import * as fc from "fast-check";
import type {
  BinaryOp,
  Expr,
  FileAst,
  ScenarioItem,
  Step,
  TypeRef,
  ValueDef,
} from "../../src/dsl/ast.js";
import { lex } from "../../src/dsl/parser/tokens.js";

// Generate syntax independently of the parser and printer. References need
// not resolve, since loading and executing the program are separate checks.
const file = fc.constant("<input>");
const span = fc.constant({ file: "<input>", line: 1, column: 1 });
const text = fc.constant("");
const name = fc
  .stringMatching(/^[A-Za-z_][A-Za-z0-9_]{0,9}$/)
  .filter((word) => lex(word).tokens[0]?.kind === "name");
const label = fc.oneof(
  fc.string({ maxLength: 40 }),
  fc.constantFrom(
    "",
    'a "quote"',
    "a\\b",
    "//",
    "35 °C",
    "A long step label ".repeat(5),
  ),
);
const number = fc.oneof(
  fc.nat(1000),
  fc.double({ min: 0, noNaN: true, noDefaultInfinity: true }),
);
const list = <T>(arb: fc.Arbitrary<T>, minLength = 0) =>
  fc.array(arb, { minLength, maxLength: 3 });

const binary = fc.constantFrom<BinaryOp>(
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
);
const leaf = fc.oneof(
  fc.record({ kind: fc.constant("number"), value: number, text }),
  fc.record({ kind: fc.constant("boolean"), value: fc.boolean(), text }),
  fc.record({ kind: fc.constant("string"), value: label, text }),
  fc.record({ kind: fc.constant("name"), name, text }),
  fc.record({ kind: fc.constant("none"), text }),
);
const { expr } = fc.letrec<{ expr: Expr }>((tie) => ({
  expr: fc.oneof(
    { maxDepth: 4, depthSize: "small", withCrossShrink: true },
    leaf,
    fc.record({
      kind: fc.constant("member"),
      object: tie("expr"),
      property: name,
      text,
    }),
    fc.record({
      kind: fc.constant("call"),
      callee: fc.oneof(name, fc.constantFrom("min", "max")),
      args: list(tie("expr")),
      text,
    }),
    fc.record({ kind: fc.constant("set"), items: list(tie("expr")), text }),
    fc.record({
      kind: fc.constant("unary"),
      op: fc.constantFrom("-", "not"),
      operand: tie("expr"),
      text,
    }),
    fc.record({
      kind: fc.constant("binary"),
      op: binary,
      left: tie("expr"),
      right: tie("expr"),
      text,
    }),
  ),
}));

// A chain of comparisons, often longer than one line of 100 characters.
const slot = fc
  .record({
    owner: fc.constantFrom("coordinator", "warehouse", "bag"),
    property: fc.constantFrom("decision", "remainingItems", "open"),
    value: leaf,
  })
  .map(({ owner, property, value }): Expr => ({
    kind: "binary",
    op: "==",
    left: {
      kind: "member",
      object: { kind: "name", name: owner, text: "" },
      property,
      text: "",
    },
    right: value as Expr,
    text: "",
  }));
const chain = fc
  .tuple(
    slot,
    fc.array(
      fc.record({
        op: fc.constantFrom<BinaryOp>("and", "or"),
        right: fc.oneof({ weight: 4, arbitrary: slot }, expr),
        nested: fc.boolean(),
      }),
      { minLength: 1, maxLength: 6 },
    ),
  )
  .map(([first, rest]) =>
    rest.reduce<Expr>(
      (left, { op, right, nested }) => ({
        kind: "binary",
        op,
        ...(nested ? { left: right, right: left } : { left, right }),
        text: "",
      }),
      first,
    ),
  );
const condition = fc.oneof(expr, chain);

const scalar = fc.constantFrom({ kind: "boolean" }, { kind: "text" });
const type: fc.Arbitrary<TypeRef> = fc.oneof(
  scalar,
  fc.constant({ kind: "number" }),
  fc.record({ kind: fc.constant("named"), name, optional: fc.boolean() }),
  fc.record({ kind: fc.constant("set"), of: name }),
);
const range = fc
  .tuple(number, number)
  .map(([a, b]) => ({ min: Math.min(a, b), max: Math.max(a, b) }));
const def: fc.Arbitrary<ValueDef> = fc.oneof(
  scalar,
  fc.record({ kind: fc.constant("enum"), members: list(name, 1) }),
  fc
    .tuple(
      fc.record(
        { kind: fc.constant("number"), unit: label },
        { requiredKeys: ["kind"] },
      ),
      fc.oneof(fc.constant({}), range),
    )
    .map(([base, bounds]) => ({ ...base, ...bounds })),
);
const property = fc.record(
  { name, type, default: expr },
  { requiredKeys: ["name", "type"] },
);
const param = fc.record({ name, type });
const params = list(param);
const assignment = fc.record({ target: list(name, 1), value: expr, span });
const effects = list(assignment);
const outcome = fc.record(
  { name, when: condition, effects },
  { requiredKeys: ["name", "effects"] },
);
const operation = fc.record(
  {
    name,
    params,
    performer: param,
    details: label,
    requires: list(condition),
    effects,
    outcomes: list(outcome),
    span,
  },
  {
    requiredKeys: ["name", "params", "requires", "effects", "outcomes", "span"],
  },
);

const step: fc.Arbitrary<Step> = fc.record(
  {
    kind: fc.constant("step"),
    label,
    op: name,
    args: list(expr),
    by: name,
    outcome: name,
    actual: label,
    note: label,
    span,
  },
  { requiredKeys: ["kind", "label", "op", "args", "span"] },
);
const laneStep = fc.oneof(
  step,
  fc.tuple(step, list(label, 1)).map(([s, after]) => ({ ...s, after })),
);
const { item } = fc.letrec<{ item: ScenarioItem; laneItem: ScenarioItem }>(
  (tie) => {
    const depth = {
      maxDepth: 4,
      depthIdentifier: fc.createDepthIdentifier(),
      withCrossShrink: true,
    };
    const repeat = (inner: fc.Arbitrary<ScenarioItem>) =>
      fc.record({
        kind: fc.constant("repeat"),
        times: fc.integer({ min: 1, max: 5 }),
        items: list(inner),
        span,
      });
    const lane = fc.record({ actor: name, items: list(tie("laneItem")), span });
    const parallel = fc.record({
      kind: fc.constant("parallel"),
      lanes: list(lane, 1),
      span,
    });
    return {
      item: fc.oneof(depth, step, repeat(tie("item")), parallel),
      laneItem: fc.oneof(depth, laneStep, repeat(tie("laneItem")), parallel),
    };
  },
);
const view = fc.oneof(
  fc.constant({}),
  fc.record({ view: fc.constantFrom("states", "interaction") }),
  fc.record({ view: fc.constant("states"), viewOf: list(name, 1) }),
);
const end = fc.record({ label, conditions: list(condition), span });
const scenario = fc
  .tuple(
    fc.record({
      name: label,
      start: list(assignment),
      items: list(item),
      ends: list(end),
      span,
    }),
    view,
    fc.option(list(fc.record({ names: list(name, 2), span })), {
      nil: undefined,
    }),
  )
  .map(([s, v, show]) => ({ ...s, ...v, ...(show !== undefined && { show }) }));

export const legacyFileAst: fc.Arbitrary<FileAst> = fc.record({
  file,
  arrows: list(
    fc.record(
      {
        op: name,
        outcome: name,
        label,
        line: fc.constantFrom("dotted", "dashed", "solid"),
        color: fc.constant("#b3261e"),
        span,
      },
      { requiredKeys: ["op", "label", "span"] },
    ),
    1,
  ),
  looks: list(
    fc.record(
      {
        entity: name,
        icon: name,
        shape: fc.constantFrom("box", "rounded", "circle", "diamond"),
        color: fc.constant("#123abc"),
        span,
      },
      { requiredKeys: ["entity", "shape", "span"] },
    ),
    1,
  ),
  icons: list(fc.record({ id: name, path: fc.constant("M1 1L2 2"), span }), 1),
  uses: list(fc.record({ path: label, span })),
  values: list(fc.record({ name, def, span })),
  entities: list(fc.record({ name, properties: list(property), span })),
  defines: list(fc.record({ name, params, body: condition, span })),
  ops: list(operation),
  instances: list(
    fc.record(
      { name, type: name, label, span },
      { requiredKeys: ["name", "type", "span"] },
    ),
  ),
  places: list(
    fc.record({
      subject: name,
      relation: fc.constantFrom("right-of", "left-of", "above", "below"),
      reference: name,
      span,
    }),
  ),
  scenarios: list(scenario),
});

export const fileAst: fc.Arbitrary<FileAst> = fc
  .tuple(legacyFileAst, list(fc.record({ name, body: condition, span })))
  .map(([ast, rules]) => ({ ...ast, ...(rules.length ? { rules } : {}) }));
