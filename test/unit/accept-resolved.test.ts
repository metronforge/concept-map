import { expect, test } from "vitest";
import { resolvedFixture } from "./fixtures/map";
import { acceptResolvedMap } from "../../src/schema/accept";
import type { ResolvedMap } from "../../src/schema";

function fixture() {
  const map = resolvedFixture();
  map.scenarios[0].nodeLabels = { a: "Start" };
  map.concepts[0].items[0].step.scenario = "normal";
  map.layout = {
    hints: [
      { kind: "pin", node: "a", at: [0, 0], strength: "required" },
      { kind: "free", edge: "ab", strength: "preferred" },
      { kind: "sameRank", nodes: ["a", "b"], strength: "preferred" },
    ],
  };
  return map;
}

for (const path of [
  "nodes.a.layer",
  "nodes.a.lane",
  "lanes.client.layer",
  "edges.ab.from",
  "edges.ab.to",
  "frames.outer.showWith[0]",
  "callouts.1[0]",
  "conceptScenario",
  "concepts[0].layer",
  "concepts[0].items[0].nodes[0]",
  "concepts[0].items[0].definition",
  "concepts[0].items[0].step.scenario",
  "concepts[0].items[0].step.step",
  "scenarios[0].steps[0].show[0]",
  "scenarios[0].steps[0].current[0]",
  "scenarios[0].steps[0].defs[0]",
  "scenarios[0].steps[0].code",
  "scenarios[0].steps[1].edges[0]",
  "scenarios[0].flow[1].node",
  "scenarios[0].flow[1].edge",
  "scenarios[0].flow[1].step",
  "scenarios[0].repeatBadges[0].edge",
  "scenarios[0].repeatBadges[0].step",
  "layout.hints[0].node",
  "layout.hints[1].edge",
  "layout.hints[2].nodes[1]",
]) {
  test(`reports a dangling reference at ${path}`, () => {
    const map = fixture();
    const keys = path.replaceAll("]", "").split(/[.[]/);
    const field = keys.pop()!;
    const parent = keys.reduce<object>((v, k) => Reflect.get(v, k), map);
    expect(Reflect.has(parent, field)).toBe(true);
    Reflect.set(parent, field, "missing");
    expect(() => acceptResolvedMap(map)).toThrow(`${path}:`);
  });
}

test("a label override must target a node", () => {
  const map = fixture();
  map.scenarios[0].nodeLabels = { missing: "Start" };
  expect(() => acceptResolvedMap(map)).toThrow(
    "scenarios[0].nodeLabels.missing:",
  );
});

test.each(["from", "to"] as const)("frame endpoint at %s", (end) => {
  const map = fixture();
  map.edges.ab[end] = "outer";
  expect(acceptResolvedMap(map).edges.ab[end]).toBe("outer");
  map.edges.ab[end] = "missing";
  expect(() => acceptResolvedMap(map)).toThrow(`edges.ab.${end}:`);
});

test("reports reference, syntax, domain and length together in order", () => {
  const map = fixture();
  map.edges.ab.to = "missing";
  map.edges.ab.path = "M0 0 Z,";
  map.nodes.a.box[1] = -1_000_000_001;
  map.title = "A".repeat(10001);
  expect(() => acceptResolvedMap(map)).toThrow(
    /edges\.ab\.to:.*edges\.ab\.path:.*nodes\.a\.box\[1\]:.*title:/s,
  );
});

test.each([Infinity, NaN, -Infinity, 1e9 + 1])("rejects %s", (number) => {
  const map = fixture();
  map.nodes.a.box[0] = number;
  expect(() => acceptResolvedMap(map)).toThrow("nodes.a.box[0]:");
});

test("checks path values even when the syntax parses", () => {
  const map = fixture();
  map.edges.ab.path = "M-1e9 1e9";
  expect(acceptResolvedMap(map).edges.ab.path).toBe("M-1e9 1e9");
  map.edges.ab.path = "M1e500 0";
  expect(() => acceptResolvedMap(map)).toThrow("edges.ab.path:");
});

type Change = (map: ResolvedMap, n: number) => void;

function limit(path: string, cap: number, set: Change) {
  test(`${path} allows exactly ${cap}`, () => {
    const map = resolvedFixture();
    set(map, cap);
    expect(() => acceptResolvedMap(map)).not.toThrow();
    set(map, cap + 1);
    expect(() => acceptResolvedMap(map)).toThrow(`${path}:`);
  });
}

limit("nodes", 500, (map, n) => {
  for (let i = 2; i < n; i++) map.nodes["n" + i] = map.nodes.a;
});
limit("edges", 2000, (map, n) => {
  for (let i = 1; i < n; i++) map.edges["e" + i] = map.edges.ab;
});
limit("frames + lanes", 200, (map, n) => {
  for (let i = 2; i < n; i++) map.frames["f" + i] = map.frames.outer;
});
limit("scenarios", 5000, (map, n) => {
  const step = { title: "", text: "" };
  map.scenarios[1] = {
    ...map.scenarios[0],
    id: "more",
    flow: undefined,
    repeatBadges: undefined,
    steps: Array.from({ length: n - 2 }, (_, i) => ({
      ...map.scenarios[0].steps[0],
      ...step,
      id: "s" + i,
      sources: [],
      deeper: [],
    })),
  };
});
limit("layout.hints", 1000, (map, n) => {
  map.layout = {
    hints: Array.from({ length: n }, () => ({
      kind: "free",
      edge: "ab",
      strength: "preferred",
    })),
  };
});
limit("edges.ab.path", 1000, (map, n) => {
  map.edges.ab.path = "M0 0" + "L1 1".repeat(n - 1);
});
limit("title", 10000, (map, n) => {
  map.title = "a".repeat(n);
});
