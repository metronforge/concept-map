import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema";
import { validateReferences } from "../../../src/schema/references";
import { check } from "../../../src/layout/index";
import { resolvedFixture } from "../fixtures/map";

/** a, b, c, d in a row along x: widths 50, 30, 50, 30; gaps 20, 20, 20. */
function row(hints: unknown[], boxes?: Record<string, number[]>) {
  const map = resolvedFixture();
  const base = map.nodes.a;
  const at: Record<string, number[]> = boxes ?? {
    a: [0, 0, 50, 30],
    b: [70, 0, 30, 30],
    c: [120, 0, 50, 30],
    d: [190, 0, 30, 30],
  };
  const nodes = Object.fromEntries(
    Object.entries(at).map(([id, box]) => [id, { ...base, box }]),
  );
  return ResolvedMapSchema.parse({
    ...map,
    nodes,
    edges: {},
    scenarios: map.scenarios.map((s) => ({
      ...s,
      flow: undefined,
      repeatBadges: undefined,
      steps: s.steps.map((step) => ({
        ...step,
        show: [],
        current: [],
        edges: [],
      })),
    })),
    layout: { hints },
  });
}
const verdicts = (map: ReturnType<typeof row>) =>
  check(map, map).constraints.filter((c) =>
    ["relation", "align", "between", "equalSpacing"].includes(c.kind),
  );

test("schema keeps defaults and rejects gaps off the grid and bad fractions", () => {
  const parse = (hint: unknown) =>
    ResolvedMapSchema.safeParse({
      ...resolvedFixture(),
      layout: { hints: [hint] },
    });
  const ok = parse({ kind: "between", node: "a", of: ["b", "c"] });
  expect(ok.success && ok.data.layout?.hints[0]).toEqual({
    kind: "between",
    node: "a",
    of: ["b", "c"],
    at: [1, 2],
    axes: ["x", "y"],
    strength: "preferred",
  });
  for (const bad of [
    { kind: "relation", node: "a", side: "right", of: "b", gap: 1 / 256 },
    { kind: "relation", node: "a", side: "right", of: "b", gap: -1 },
    { kind: "between", node: "a", of: ["b", "c"], at: [2, 2] },
    { kind: "between", node: "a", of: ["b", "c"], at: [1, 65] },
    { kind: "between", node: "a", of: ["b", "c"], axes: ["x", "x"] },
    { kind: "between", node: "a", of: ["b", "c"], axes: [] },
    { kind: "align", nodes: ["a"], same: "x" },
    { kind: "equalSpacing", nodes: ["a", "b"], axis: "x" },
  ])
    expect(parse(bad).success, JSON.stringify(bad)).toBe(false);
});

test("references reject unknown and repeated nodes within one hint only", () => {
  expect(() =>
    validateReferences(
      row([
        { kind: "align", nodes: ["a", "b"], same: "y" },
        { kind: "relation", node: "b", side: "right", of: "a" },
      ]),
    ),
  ).not.toThrow();
  expect(() =>
    validateReferences(row([{ kind: "between", node: "a", of: ["a", "b"] }])),
  ).toThrow(/layout\.hints\[0\]\.of\[0\].*repeats/);
  expect(() =>
    validateReferences(
      row([{ kind: "relation", node: "a", side: "right", of: "zz" }]),
    ),
  ).toThrow(/layout\.hints\[0\]\.of: unknown node “zz”/);
});

test("check measures each relation kind on the drawn boxes", () => {
  const map = row([
    {
      kind: "relation",
      node: "b",
      side: "right",
      of: "a",
      gap: 20,
      exact: true,
    },
    { kind: "relation", node: "b", side: "right", of: "a", gap: 21 },
    { kind: "align", nodes: ["a", "b", "c", "d"], same: "y", anchor: "start" },
    { kind: "align", nodes: ["a", "c"], same: "y", anchor: "end" },
    { kind: "between", node: "b", of: ["a", "c"], axes: ["x"] },
    { kind: "between", node: "b", of: ["a", "d"], axes: ["x"] },
    { kind: "equalSpacing", nodes: ["a", "b", "c", "d"], axis: "x" },
  ]);
  expect(verdicts(map).map((v) => v.holds)).toEqual([
    true,
    false,
    true,
    true,
    true,
    false,
    false, // gaps 20 are below the cross-axis minimum of 32
  ]);
  expect(verdicts(map)[1].message).toContain("gap 20, stated at least 21");
});

test("tolerance is half a grid step and the default gap follows direction", () => {
  const near = row([{ kind: "align", nodes: ["a", "b"], same: "y" }], {
    a: [0, 0, 50, 30],
    b: [70, 1 / 128, 30, 30],
  });
  const far = row([{ kind: "align", nodes: ["a", "b"], same: "y" }], {
    a: [0, 0, 50, 30],
    b: [70, 1 / 64, 30, 30],
  });
  expect(verdicts(near)[0].holds).toBe(true);
  expect(verdicts(far)[0].holds).toBe(false);
  const spaced = (direction: "down" | "right") => {
    const map = row([{ kind: "relation", node: "b", side: "right", of: "a" }], {
      a: [0, 0, 50, 30],
      b: [90, 0, 30, 30],
    });
    return verdicts({ ...map, direction })[0].holds;
  };
  expect(spaced("down")).toBe(true); // across the rank axis: 40 >= 32
  expect(spaced("right")).toBe(false); // along the rank axis: 40 < 64
});
