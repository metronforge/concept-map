import { expect, test } from "vitest";
import { check } from "../../../src/layout/index";
import { polylines } from "../../../src/layout/stages/paths";
import { COORDINATE_LIMIT } from "../../../src/layout/stages/finite-domain";
import { judgeContacts } from "../../../src/layout/stages/uncertainty";
import { resolvedMaps } from "../fixtures/maps";

const base = resolvedMaps()[0].map;
const firstEdge = Object.keys(base.edges)[0];
const firstNode = Object.keys(base.nodes)[0];
const withPath = (path: string) => {
  const map = structuredClone(base);
  map.edges[firstEdge].path = path;
  return map;
};

test.each([
  "M1e308 0 l1e308 0",
  "M1e308 0 c1e308 0 1e308 0 1e308 0",
  "M0 1e308 v1e308",
  "M0 0 A1e308 1e308 0 0 1 10 10",
])("finite tokens with non-finite geometry fail: %s", (path) => {
  expect(() => polylines(path)).toThrow(/not finite/);
  expect(() => check(withPath(path), withPath(path))).toThrow(
    new RegExp(`edge “${firstEdge}”`),
  );
});

test("finite paths beyond the supported magnitude fail with the edge id", () => {
  const path = `M0 0 L${COORDINATE_LIMIT * 2} 0`;
  expect(polylines(path)).toHaveLength(1);
  expect(() => check(withPath(path), withPath(path))).toThrow(
    new RegExp(`edge “${firstEdge}”.*outside`),
  );
});

test("a box whose x + w leaves the domain fails with the node id", () => {
  const map = structuredClone(base);
  map.nodes[firstNode].box = [COORDINATE_LIMIT - 1, 0, 10, 10];
  expect(() => check(map, map)).toThrow(
    new RegExp(`box “${firstNode}”.*outside`),
  );
});

test("cancellation of large relative moves keeps an ordinary verdict", () => {
  const path = "M0 0 l9e8 0 l-9e8 0 l0 10";
  expect(polylines(path)[0].at(-1)).toEqual([0, 10]);
});

test("a large but supported translation gives the same verdict", () => {
  const shift = 1e8;
  const moved = structuredClone(base);
  for (const node of Object.values(moved.nodes)) {
    node.box = [node.box[0] + shift, node.box[1], node.box[2], node.box[3]];
  }
  for (const edge of Object.values(moved.edges)) {
    const lines = polylines(edge.path);
    edge.path = lines
      .map((l) => "M" + l.map(([x, y]) => `${x + shift} ${y}`).join(" L"))
      .join(" ");
    if (edge.label)
      edge.label.at = [edge.label.at[0] + shift, edge.label.at[1]];
    if (edge.badge) edge.badge = [edge.badge[0] + shift, edge.badge[1]];
  }
  moved.scenarios.forEach((s) =>
    (s.repeatBadges ?? []).forEach((b) => (b.at = [b.at[0] + shift, b.at[1]])),
  );
  moved.viewBox = [moved.viewBox[0] + shift, moved.viewBox[1]];
  const report = check(moved, moved);
  // A share is null only when there is nothing to count (no return arrows).
  expect(JSON.stringify(report).replaceAll('"share":null', "")).not.toMatch(
    /NaN|Infinity|null/,
  );
});

test("the contact judge never turns a NaN gap into a clean verdict", () => {
  const shapes = { labels: [] } as unknown as Parameters<
    typeof judgeContacts
  >[0];
  const judge = judgeContacts(shapes, 10.5, 2.6, 1);
  expect(() => judge([], "label:a", "node:b", Number.NaN)).toThrow(
    /label:a and node:b/,
  );
  expect(() => judge([], "a", "b", -Infinity)).toThrow(RangeError);
  const list: unknown[] = [];
  judge(list, "label:a", "line:a", Infinity);
  expect(list).toEqual([]);
});
