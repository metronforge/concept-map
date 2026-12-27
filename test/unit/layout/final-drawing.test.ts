import { expect, test, vi } from "vitest";
import { ResolvedMapSchema, type ResolvedMap } from "@src/schema.js";
import {
  finalDrawing,
  undoneDecisions,
  type Published,
} from "@src/layout/final-drawing.js";
import { finishDrawing } from "@src/layout/finish-routes.js";
import { routeDrawings } from "@src/layout/route-drawings.js";
import { routingFacts } from "@src/layout/route-facts.js";
import { routingPolicy, screenDrawing } from "@src/layout/screen-drawing.js";
import { fontTableMeasurer } from "@src/layout/measure.js";
import type { LayoutResult } from "@src/layout/types.js";
import fixture from "../../fixtures/map.json" with { type: "json" };
import { routingFixture } from "./same-rank-routing-fixture.js";

function badge(y: number) {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  map.edges.ab.badge = [35, y];
  return map;
}

const published = (raw: ResolvedMap, resolved = raw) => ({ raw, resolved });
const engine = badge(45);
const facts = (map: ResolvedMap) => routingFacts(engine, map);
const safe = ({ resolved }: Published) =>
  screenDrawing(facts(resolved), [facts(engine)], routingPolicy).safe;

test("the final screen stops cumulative drift even when each badge move passes", () => {
  const { original } = routingFixture([]);
  const middle = badge(44.25);
  const last = badge(43.5);
  const [a, b, c] = [engine, middle, last].map(facts);
  expect([a, b, c].map((f) => f.pairs[0].contact.gap)).toEqual([
    -0.286, -0.357, -0.429,
  ]);
  expect(screenDrawing(b, [a], routingPolicy).safe).toBe(true);
  expect(screenDrawing(c, [b], routingPolicy).safe).toBe(true);
  const step = structuredClone(original);
  const draw = vi.fn((item: LayoutResult) =>
    published(item === step ? middle : engine),
  );
  const resolved = finalDrawing(
    published(last),
    badge(43),
    [
      ["placement", original],
      ["return", step],
      ["detour", structuredClone(original)],
    ],
    published(engine),
    draw,
    safe,
  );
  expect(resolved).toBe(middle);
  expect(undoneDecisions.get(resolved)).toEqual(["joint", "detour"]);
  expect(draw).toHaveBeenCalledExactlyOnceWith(step);
});

test("the engine wins if no accepted route still passes", () => {
  const { original } = routingFixture([]);
  const last = badge(43.5);
  const resolved = finalDrawing(
    published(last),
    last,
    [
      ["free", original],
      ["relations", structuredClone(original)],
    ],
    published(engine),
    () => published(badge(43)),
    safe,
  );
  expect(resolved).toBe(engine);
  expect(undoneDecisions.get(resolved)).toEqual(["relations", "free"]);
});

test("a safe joint choice leaves the earlier winners untouched", () => {
  const { original } = routingFixture([]);
  const selected = badge(44.25);
  const draw = vi.fn();
  const resolved = finalDrawing(
    published(badge(44.5)),
    selected,
    [["placement", original]],
    published(engine),
    draw,
    safe,
  );
  expect(resolved).toBe(selected);
  expect(undoneDecisions.has(resolved)).toBe(false);
  expect(draw).not.toHaveBeenCalled();
});

function routesAtWidth(widthEm?: number) {
  const { source, graph, original, resolve } = routingFixture([]);
  const measurer = fontTableMeasurer;
  const routes = routeDrawings(
    source,
    graph,
    original,
    measurer,
    widthEm ? { measurer, widthEm } : undefined,
  );
  const earlier = structuredClone(original);
  earlier.nodes.c[0] += 20;
  const last = structuredClone(earlier);
  last.nodes.c = [140, 120, 60, 36];
  routes.winners.push(["free", earlier], ["relations", last]);
  const publish = (result: LayoutResult) => published(resolve(result));
  return {
    routes: { ...routes, publish },
    earlier: resolve(earlier),
    last: resolve(last),
  };
}

test("a final route that hits a box restores the latest safe placement", () => {
  const { routes, last, earlier } = routesAtWidth();
  const { resolved } = finishDrawing(routes, published(last), "test");
  expect(resolved.nodes.c.box).toEqual(earlier.nodes.c.box);
  expect(undoneDecisions.get(resolved)).toEqual(["relations"]);
});

test.each(["raw", "resolved"])(
  "the final screen checks the %s annotations",
  (pass) => {
    const { routes, earlier } = routesAtWidth(39);
    const bad = structuredClone(earlier);
    const [x, y] = bad.nodes.c.box;
    bad.edges.ab.badge = [x + 10, y + 10];
    const current = { ...published(earlier), [pass]: bad };
    const { resolved } = finishDrawing(routes, current, "test");
    expect(resolved).not.toBe(current.resolved);
    expect(undoneDecisions.get(resolved)).toEqual(["relations"]);
  },
);

test("undoing the only required free route cannot return a ranked arrow", () => {
  const { routes, last } = routesAtWidth();
  routes.winners.splice(0, 1);
  routes.winners[0] = [
    "free",
    routes.winners[0][1],
    ["constraint:layout.hints[0]: free (ab)"],
  ];
  expect(() => finishDrawing(routes, published(last), "test")).toThrow(
    expect.objectContaining({
      name: "ResultRejectedError",
      constraint: "free",
    }),
  );
});

test("names the box and arrow when the final screen drops a preference", () => {
  const { routes, earlier, last } = routesAtWidth();
  const [, y] = last.nodes.c.box;
  const [, aTop, , aHeight] = last.nodes.a.box;
  const relation = {
    kind: "relation",
    node: "c",
    of: "a",
    side: "below",
    exact: true,
    gap: y - aTop - aHeight,
    strength: "preferred",
  } as const;
  const hint = {
    ...relation,
    path: "layout.hints[0]",
    origin: "stated",
  } as const;
  routes.source.layout = { hints: [relation] };
  const preferred = {
    result: routes.winners[1][1],
    before: routes.winners[0][1],
    hints: [hint],
  };
  const { resolved, hints } = finishDrawing(
    { ...routes, preferred, reportHintDefects: true },
    { ...published(last), preferredBefore: published(earlier) },
    "test",
  );
  expect(resolved.nodes.c.box).toEqual(earlier.nodes.c.box);
  expect(hints[0]).toMatchObject({
    message: "it would add hard defects",
    defects: expect.arrayContaining([
      { kind: "line-box", objects: ["node:c", "line:ab"] },
    ]),
  });
});
