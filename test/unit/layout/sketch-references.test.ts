import { afterEach, expect, test, vi } from "vitest";
import { routingFixture } from "./same-rank-routing-fixture.js";
import { routeDrawings } from "../../../src/layout/route-drawings.js";
import { chooseSketch } from "../../../src/layout/sketch-route.js";
import { sketchSafety } from "../../../src/layout/sketch-safety.js";
import { shortenSketchRoutes } from "../../../src/layout/sketch-returns.js";
import { shortenArrows } from "../../../src/layout/sketch-shortcuts.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import * as channel from "../../../src/layout/route/channel-layout.js";
import * as placement from "../../../src/layout/sketch-placement-routes.js";
import * as agreement from "../../../src/layout/sketch-agreement.js";
import * as screen from "../../../src/layout/screen-drawing.js";

afterEach(() => vi.restoreAllMocks());

// Control which proposals reach the decision. Run the real safety check
// and inspect its references by identity, including the cached engine facts.
function trial(blocked = false) {
  const { source, graph, problem, original } = routingFixture([]);
  if (blocked) original.nodes.c = [150, 120, 60, 36];
  const winner = structuredClone(original);
  const next = structuredClone(winner);
  const routes = routeDrawings(source, graph, original, fontTableMeasurer);
  const spy = vi.spyOn(screen, "screenDrawing");
  const sawBoth = () => {
    const call = spy.mock.calls.find(
      ([after, refs]) =>
        after === routes.draw(next).raw && refs[0] === routes.draw(winner).raw,
    );
    expect(call?.[1]).toHaveLength(2);
    expect(call?.[1][1]).toBe(routes.draw(original).raw);
  };
  return { graph, problem, original, routes, winner, next, sawBoth };
}

test("placement checks the running winner as well as the engine", () => {
  const f = trial();
  vi.spyOn(placement, "placementRoutes").mockReturnValue([f.winner, f.next]);
  vi.spyOn(agreement, "meritsSketchCheck").mockReturnValue(true);
  expect(chooseSketch(f.routes, f.problem)).toBe(f.next);
  f.sawBoth();
});

test("a detour checks the placed winner and the original engine", () => {
  const f = trial(true);
  f.next.edges.ab.points = [
    [30, 36],
    [30, 80],
    [330, 80],
    [330, 120],
  ];
  vi.spyOn(placement, "placementRoutes").mockReturnValue([f.winner]);
  vi.spyOn(agreement, "meritsSketchCheck").mockReturnValue(true);
  vi.spyOn(channel, "routeLayout").mockReturnValue(f.next);
  expect(chooseSketch(f.routes, f.problem)).toBe(f.next);
  f.sawBoth();
});

test("a straight return must pass the current best and the engine", () => {
  const f = trial();
  const candidate = structuredClone(f.original);
  candidate.nodes.a = [300, 0, 60, 36];
  candidate.nodes.b = [0, 0, 60, 36];
  candidate.edges.ab.points = [
    [300, 18],
    [60, 18],
  ];
  vi.spyOn(agreement, "sketchOrder").mockImplementation((_, nodes) =>
    nodes === candidate.nodes ? 1 : 0,
  );
  vi.spyOn(channel, "routeLayout").mockReturnValue(f.next);
  const result = shortenSketchRoutes(
    f.problem,
    f.graph,
    f.original,
    f.winner,
    [candidate],
    (route) => (route === candidate ? 7 : 2),
    sketchSafety(f.routes),
    f.routes.winners,
  );
  expect(result).toBe(f.next);
  f.sawBoth();
});

test("arrow shortening checks the best shortcut so far and the engine", () => {
  const f = trial();
  const candidate = structuredClone(f.original);
  vi.spyOn(channel, "routeLayout")
    .mockReturnValueOnce(f.winner)
    .mockReturnValue(f.next);
  const result = shortenArrows(
    f.graph,
    candidate,
    2,
    (route) => (route === candidate ? 4 : route === f.winner ? 3 : 2),
    sketchSafety(f.routes),
  );
  expect(result).toBe(f.next);
  f.sawBoth();
});
