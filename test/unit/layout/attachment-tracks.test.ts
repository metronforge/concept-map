import { expect, test } from "vitest";
import { buildProblem, problemGraph } from "@src/layout/build-problem.js";
import { fontTableMeasurer } from "@src/layout/measure.js";
import { routingFacts } from "@src/layout/route-facts.js";
import { sketchChannels } from "@src/layout/route/channel-attachments.js";
import { attachmentGeometry } from "@src/layout/route/channel-geometry.js";
import { routeBounds, routeLayout } from "@src/layout/route/channel-layout.js";
import type { LayoutResult } from "@src/layout/types.js";
import { drawing } from "./same-rank-fixture.js";

// C's number reaches x=166. D's marker reaches four units left of D.
// The box-only grid goes through the number. The other side has a label.
function channels(left: number, label: number) {
  const map = drawing();
  map.viewBox = [300, 480];
  map.nodes.a.box = [35, 410, 134, 36];
  map.nodes.b.box = [50, 20, 104, 36];
  map.nodes.c = { label: "C", layer: "service", box: [40, 300, 120, 36] };
  map.nodes.d = { label: "D", layer: "service", box: [left, 126, 88, 36] };
  map.callouts = { "1": ["d"] };
  map.scenarios[0].display.nodeBadges = true;
  map.scenarios[0].steps[0].current = ["c"];
  map.scenarios[0].steps[0].show = ["a", "b", "c", "d"];
  const edge = { from: "a", to: "b", label: "X" };
  const source = { ...map, edges: { ab: edge } };
  const graph = problemGraph(
    buildProblem(source, fontTableMeasurer.measure, false),
  );
  const original: LayoutResult = {
    nodes: Object.fromEntries(
      Object.entries(map.nodes).map(([id, n]) => [id, n.box]),
    ),
    edges: {
      ab: {
        points: [
          [102, 410],
          [102, 56],
        ],
      },
    },
    lanes: {},
  };
  const read = (r: LayoutResult) =>
    routingFacts(source, {
      ...map,
      edges: {
        ab: {
          ...edge,
          label: { text: "X", at: [label, 220] },
          path: "M" + r.edges.ab.points.join(" L"),
        },
      },
    });
  const geometry = attachmentGeometry(source);
  const { nodes } = original;
  const draw = (tracks?: ReturnType<typeof sketchChannels>) =>
    routeLayout(
      { ...graph, geometry, tracks },
      original,
      nodes,
      routeBounds(nodes),
    )!;
  const plain = draw();
  const chosen = draw(sketchChannels(read));
  const crowded = (r: LayoutResult) =>
    read(r).pairs.some((p) => p.contact.a === "label:ab");
  expect(crowded(plain)).toBe(true);
  expect(chosen.edges.ab.points).toHaveLength(6);
  return { track: chosen.edges.ab.points[2][0], crowded: crowded(chosen) };
}

test("a return can thread the open gap between a number and a marker", () => {
  const { track, crowded } = channels(172, 35);
  expect(track).toBeGreaterThan(166);
  expect(track).toBeLessThan(168);
  expect(crowded).toBe(false);
});

test("when the gap closes the detour leaves space for a label", () => {
  const { track, crowded } = channels(168, 40);
  expect(track).toBeLessThan(37.5);
  expect(crowded).toBe(false);
});

test("a crowded detour never falls back through a number", () => {
  expect(channels(168, 35).track).toBeLessThan(40);
});
