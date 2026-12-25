import { expect, test } from "vitest";
import {
  ResolvedMapSchema,
  SourceMapSchema,
  renderSvg,
} from "../../src/index.js";
import { layout, check, checkNodeText } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { shapesMap } from "./fixtures/shapes.js";
import { resolvedFixture } from "./fixtures/map.js";
import {
  nodeStepAnchors,
  calloutAnchors,
} from "../../src/layout/node-attachments.js";
import { derive, initialState } from "../../src/index.js";
import door from "../../examples/door/shapes.json" with { type: "json" };

test("only a kind may declare a shape and marks cannot carry icons", () => {
  const m = shapesMap();
  for (const shape of ["initial", "final", "bar"]) {
    const kinds = {
      ...m.kinds,
      [shape]: { shape, label: "Mark", icon: "user" },
    };
    expect(
      SourceMapSchema.safeParse({ ...m, kinds }).error?.issues[0].path,
    ).toEqual(["kinds", shape, "icon"]);
    expect(
      ResolvedMapSchema.safeParse({ ...resolvedFixture(), kinds }).error
        ?.issues[0].path,
    ).toEqual(["kinds", shape, "icon"]);
  }
  expect(
    SourceMapSchema.safeParse({
      ...m,
      nodes: { ...m.nodes, box: { ...m.nodes.box, shape: "circle" } },
    }).success,
  ).toBe(false);
});
test("the door starts with a filled disc and finishes with a ring and dot", async () => {
  const d = await layout(door, dagreEngine);
  expect(d.nodes.start.box.slice(2)).toEqual([16, 16]);
  expect(d.nodes.end.box.slice(2)).toEqual([20, 20]);
  expect(renderSvg(d)).toContain('class="dot"');
  expect(check(d, d).routes).toEqual([]);
});
test("an authored disc is round and detached paths and corner text are reported", async () => {
  const m = resolvedFixture();
  const a = m.nodes.a;
  a.box = [10, 10, 80, 40];
  a.kind = "disc";
  m.kinds = { disc: { label: "Disc", shape: "circle" } };
  m.edges.ab.path = "M90 30L130 30";
  const d = await layout(m, dagreEngine);
  expect(d.nodes.a.box).toEqual(a.box);
  expect(d.edges.ab.path).toBe(m.edges.ab.path);
  expect(renderSvg(d)).toContain(
    'class="outline shape-circle" x="30" y="10" width="40" height="40" rx="20"',
  );
  expect(check(d, d).routes).toContainEqual(
    expect.objectContaining({ edge: "ab", kind: "detached", end: "from" }),
  );
  const findings = checkNodeText(d, d, () => ({
    box: [31, 11, 4, 4],
    fontSize: 10,
    measurement: "measured",
    uncertainty: 0,
  }));
  expect(findings.some((f) => f.node === "a")).toBe(true);
});
test("visit and callout anchors agree with the player on the circle", async () => {
  const m = shapesMap();
  const d = await layout(m, dagreEngine);
  const s = d.scenarios[0];
  s.display.nodeBadges = true;
  s.steps[0].edges = [];
  d.callouts = { "1": ["circle"] };
  const box = d.nodes.circle.box,
    boxes = { circle: box };
  const [x, y, w, h] = box;
  const [visit] = nodeStepAnchors(d, 10.5, boxes);
  const [callout] = calloutAnchors(d, 10.5, boxes);
  for (const {
    at: [a, b],
  } of [visit, callout])
    expect(Math.hypot(a - x - w / 2, b - y - h / 2)).toBeCloseTo(w / 2, 8);
  const badge = derive(d, initialState).badges[0];
  expect([badge.x, badge.y]).toEqual(visit.at);
  expect(renderSvg(d)).toContain(`cx="${callout.at[0]}" cy="${callout.at[1]}"`);
});
