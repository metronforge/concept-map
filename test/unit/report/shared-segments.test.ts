import { describe, expect, it } from "vitest";
import { check } from "../../../src/layout/index";
import { sharedSegments } from "../../../src/layout/stages/shared-segments";
import { ResolvedMapSchema, SourceMapSchema } from "../../../src/schema";

const box = (x: number, y: number): [number, number, number, number] => [
  x,
  y,
  40,
  24,
];

/** A parsed source and resolved map with the given arrows and paths. */
function drawing(
  edges: Record<string, { from: string; to: string; path: string }>,
) {
  const nodes = {
    a: { label: "A", layer: "plain", box: box(0, 0) },
    b: { label: "B", layer: "plain", box: box(0, 200) },
    c: { label: "C", layer: "plain", box: box(200, 0) },
    d: { label: "D", layer: "plain", box: box(200, 200) },
  };
  const source = SourceMapSchema.parse({
    format: 3,
    id: "shared",
    title: "Shared",
    layers: { plain: { label: "Plain" } },
    nodes: Object.fromEntries(
      Object.entries(nodes).map(([id, { label, layer }]) => [
        id,
        { label, layer },
      ]),
    ),
    edges: Object.fromEntries(
      Object.entries(edges).map(([id, { from, to }]) => [id, { from, to }]),
    ),
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["a"] }],
      },
    ],
  });
  const resolved = ResolvedMapSchema.parse({
    ...source,
    viewBox: [400, 400],
    nodes,
    edges,
  });
  return { source, resolved };
}

describe("sharedSegments", () => {
  it("reports every pair of loops drawn on the same lines of one box (#432)", () => {
    const { resolved } = drawing({
      resolve: { from: "a", to: "a", path: "M40,6 L64,6 L64,18 L40,18" },
      check: { from: "a", to: "a", path: "M40,6 L168.8,6 L168.8,18 L40,18" },
      retry: { from: "a", to: "a", path: "M40,6 L353.2,6 L353.2,18 L40,18" },
    });
    expect(sharedSegments(resolved, 10, 1).map(({ a, b }) => [a, b])).toEqual([
      ["check", "resolve"],
      ["check", "retry"],
      ["resolve", "retry"],
    ]);
  });

  it("allows arrows that meet at a box to share the stub into it", () => {
    const { resolved } = drawing({
      one: { from: "a", to: "d", path: "M20,24 L20,100 L220,100 L220,200" },
      two: {
        from: "b",
        to: "d",
        path: "M40,212 L120,212 L120,100 L220,100 L220,200",
      },
    });
    expect(sharedSegments(resolved, 10, 1)).toEqual([]);
  });

  it("reports arrows without a common box that run on one line", () => {
    const { resolved } = drawing({
      one: { from: "a", to: "d", path: "M20,24 L20,100 L220,100 L220,200" },
      two: {
        from: "b",
        to: "c",
        path: "M20,200 L20,150 L60,100 L180,100 L220,24",
      },
    });
    expect(sharedSegments(resolved, 10, 1)).toEqual([
      { a: "one", b: "two", length: 12 },
    ]);
  });

  const pair = (second: string) =>
    drawing({
      one: { from: "a", to: "c", path: "M40,12 L200,12" },
      two: { from: "b", to: "d", path: second },
    }).resolved;

  it("ignores parallel arrows one unit apart", () => {
    expect(sharedSegments(pair("M40,13 L200,13"), 10, 1)).toEqual([]);
  });

  it("ignores arrows that touch at one point", () => {
    expect(sharedSegments(pair("M100,12 L100,200"), 10, 1)).toEqual([]);
  });

  it("ignores an overlap equal to the tolerance and reports a longer one", () => {
    expect(sharedSegments(pair("M199,12 L240,12"), 10, 1)).toEqual([]);
    expect(sharedSegments(pair("M198.99,12 L240,12"), 10, 1)).toEqual([
      { a: "one", b: "two", length: 0.1 },
    ]);
  });
});

it("check() counts each shared pair as a hard defect in lines.shared", () => {
  const apart = drawing({
    one: { from: "a", to: "d", path: "M20,24 L20,100 L220,100 L220,200" },
    two: {
      from: "b",
      to: "c",
      path: "M20,200 L20,150 L60,110 L180,110 L220,24",
    },
  });
  const shared = drawing({
    one: { from: "a", to: "d", path: "M20,24 L20,100 L220,100 L220,200" },
    two: {
      from: "b",
      to: "c",
      path: "M20,200 L20,150 L60,100 L180,100 L220,24",
    },
  });
  const before = check(apart.source, apart.resolved);
  const after = check(shared.source, shared.resolved);
  expect(before.lines.shared).toEqual([]);
  expect(after.lines.shared).toEqual([{ a: "one", b: "two", length: 11.43 }]);
  expect(after.hard - before.hard).toBe(1);
});
