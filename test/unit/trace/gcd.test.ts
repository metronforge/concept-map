import { expect, it } from "vitest";
import map from "../../../examples/gcd/map.json" with { type: "json" };
import { recorder } from "../../../src/trace/index.js";
import { SourceMapSchema } from "../../../src/schema.js";
import { layout, validateReferences } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { planFlow } from "../../../src/model/flow.js";

function gcd(a: number, b: number, omit = false) {
  const rec = recorder(map);
  rec.step("Read the input");
  rec.hop("input", { a, b }, `a = ${a}, b = ${b}`);
  rec.hop("test");
  for (let loop = 1; b !== 0; loop++) {
    rec.step(`Loop ${loop}`);
    const r = a % b;
    rec.hop("remainder", { r }, `${a} mod ${b} = ${r}`);
    [a, b] = [b, r];
    rec.hop("update", { a, b }, `a = ${a}, b = ${b}`);
    rec.hop("test");
    if (omit && loop > 2 && loop < 14) rec.skip();
  }
  rec.step("Return the result");
  rec.hop("result", {}, `result = ${a}`);
  return rec;
}

const run = { id: "run", label: "Run" };
const shorten = { first: 2, last: 1 };

it.each([
  [48, 18, 0],
  [5, 0, 1],
])("matches the authored run of gcd(%i, %i)", (a, b, index) => {
  const expected = map.scenarios[index];
  const actual = gcd(a, b).scenario({ ...run, repeat: ["loop"] });
  const visit = ({
    node,
    edge,
    set,
  }: {
    node: string;
    edge?: string;
    set?: object;
  }) => ({ node, edge, set });
  const step = ({
    edges,
    current,
  }: {
    edges: string[];
    current: string[];
  }) => ({ edges, current });
  expect(actual.flow.map(visit)).toStrictEqual(expected.flow.map(visit));
  expect(actual.steps.map(step)).toEqual(expected.steps.map(step));
  expect(actual.repeatBadges).toEqual(
    expected.repeatBadges?.map(({ edge, step }) => ({
      edge,
      step: `step-${expected.steps.findIndex((s) => s.id === step) + 1}`,
    })),
  );
  expect(actual.variables).toEqual(b ? ["a", "b", "r"] : ["a", "b"]);
});

function state(flow: { set?: object }[]) {
  return flow.reduce((values, hop) => ({ ...values, ...hop.set }), {});
}

it("keeps the last turn's input after eleven omitted turns, with no arrow travel in the gap", async () => {
  const rec = gcd(987, 610);
  const full = rec.scenario(run);
  const short = rec.scenario({ ...run, shorten });
  expect(short).toEqual(gcd(987, 610, true).scenario(run));
  expect(rec.scenario(run)).toEqual(full);
  expect(short.steps.map((s) => s.title)).toEqual([
    "Read the input",
    "Loop 1",
    "Loop 2",
    "Skipped 11 steps",
    "Loop 14",
    "Return the result",
  ]);
  const gap = short.flow.findIndex((h) => h.step === "step-4");
  expect(short.flow.filter((h) => h.step === "step-4")).toEqual([
    { node: "test", step: "step-4", log: [], set: { a: 2, b: 1, r: 1 } },
  ]);
  expect(state(short.flow.slice(0, gap + 1))).toEqual(
    state(full.flow.slice(0, -4)),
  );
  expect(short.flow.slice(gap + 1).map((h) => h.set)).toEqual(
    full.flow.slice(-4).map((h) => h.set),
  );
  const source = SourceMapSchema.parse({ ...map, scenarios: [short] });
  validateReferences(source);
  const plan = planFlow(await layout(source, dagreEngine), 0, {
    length: () => 50,
  });
  const { startSegment, segment } = plan.hops[gap];
  expect(
    plan.segments
      .slice(startSegment, segment + 1)
      .some((s) => s.type === "travel"),
  ).toBe(false);
});

it.each(["node", "edge"] as const)(
  "rejects a missing %s in a tampered run",
  (field) => {
    const scenario = gcd(5, 0).scenario(run);
    scenario.flow[1][field] = "missing";
    const source = SourceMapSchema.parse({ ...map, scenarios: [scenario] });
    expect(() => validateReferences(source)).toThrow(`flow[1].${field}`);
  },
);
