import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import { timeline } from "../../src/timeline/index.js";
import { reducedFlow } from "../../src/model/flow.js";
import { renderSvg } from "../../src/index.js";
import { resolvedFixture } from "./fixtures/map.js";

test.prop([
  fc.array(fc.integer({ min: 1, max: 4000 }), { minLength: 6, maxLength: 6 }),
  fc.boolean(),
])("a seek is independent of order, even inside squeezed hops", (gaps, all) => {
  const map = resolvedFixture();
  const story = map.scenarios[0];
  story.flow?.sort(
    (a, b) =>
      story.steps.findIndex((s) => s.id === a.step) -
      story.steps.findIndex((s) => s.id === b.step),
  );
  let start = gaps[0];
  const starts = Object.fromEntries(
    story.steps.map(({ id }, i) => {
      const next = start;
      start += gaps[1 + (i % 5)];
      return [id, next];
    }),
  );
  const line = timeline(map, {
    starts,
    end: start,
    view: all ? "all" : "step",
  });
  const times = [
    0,
    ...line.steps.flatMap(({ start, end }) => [start, (start + end) / 2]),
    line.duration,
  ];
  const moments = times.map((time) => line.at(time));
  expect(times.toReversed().map((time) => line.at(time))).toEqual(
    moments.toReversed(),
  );
  expect(moments.map((m) => m.hops)).toEqual(
    moments.map((m) => m.hops).toSorted((a, b) => a - b),
  );
  expect(line.at(0).dot).toBeUndefined();
  for (const [i, step] of line.steps.entries()) {
    expect(line.at(step.start).state.step).toBe(i);
    expect(line.at(step.end).hops).toBeGreaterThanOrEqual(
      story.flow!.filter((h) =>
        story.steps.slice(0, i + 1).some((s) => s.id === h.step),
      ).length,
    );
  }
  const final = line.at(start);
  expect(line.at(start + 100)).toEqual(final);
  expect(final.hops).toBe(story.flow!.length);
  expect(final.dot).toBeUndefined();
  if (all) {
    const { trail, visited, failed } = reducedFlow(map, 0);
    expect(final).toMatchObject({ trail, visited, failed });
  } else expect(final).toMatchObject({ trail: [], visited: [] });
});

test("rejects unknown scenarios, unknown or missing steps and invalid times", () => {
  const map = resolvedFixture();
  const story = map.scenarios[0];
  const starts = Object.fromEntries(
    story.steps.map(({ id }, i) => [id, i * 10]),
  );
  const [first, second] = story.steps;
  expect(() => timeline(map, { scenario: "unknown" })).toThrow(/unknown/i);
  expect(() => timeline(map, { starts: { ...starts, extra: 10 } })).toThrow(
    /extra.*10/i,
  );
  expect(() => timeline(map, { starts: {} })).toThrow(first.id);
  expect(() =>
    timeline(map, { starts: { ...starts, [second.id]: 0 } }),
  ).toThrow(second.id);
  expect(() =>
    timeline(map, { starts: { ...starts, [first.id]: -1 } }),
  ).toThrow(/-1/);
  expect(() =>
    timeline(map, { starts: { ...starts, [first.id]: Infinity } }),
  ).toThrow(/Infinity/);
  expect(() => timeline(map, { starts, end: -1 })).toThrow(/-1/);
  expect(() => timeline(map).at(NaN)).toThrow(/NaN/);
});

test("keeps natural step time, and changes only coordinates on a different drawing", () => {
  const map = resolvedFixture();
  const line = timeline(map);
  expect(line.steps.every(({ start, end }) => end - start >= 2000)).toBe(true);
  const moved = structuredClone(map);
  for (const n of Object.values(moved.nodes)) n.box[0] += 100;
  moved.edges.ab.path = "M135 40 V100";
  const { dot, ...moment } = line.at(1);
  expect(line.at(1, moved)).toEqual({
    ...moment,
    dot: { ...dot, x: dot!.x + 100 },
  });
  expect(() => line.at(1, { ...moved, id: "another" })).toThrow(/another/);
});

test("server rendering shows the token and rejects two frame sources", () => {
  const map = resolvedFixture();
  const moment = timeline(map).at(1);
  expect(renderSvg(map, { moment })).toContain(
    `class="token" cx="${moment.dot!.x}" cy="${moment.dot!.y}" visibility="visible"`,
  );
  expect(() => renderSvg(map, { frame: {} as never, moment })).toThrow(
    /frame.*moment/i,
  );
});

test.each(["step", "all"] as const)(
  "rejects an early end without starts in %s view",
  (view) => {
    const map = resolvedFixture();
    const natural = timeline(map, { view }).duration;
    const end = Math.floor(natural) - 1;
    expect(() => timeline(map, { view, end })).toThrow(
      new RegExp(`End ${end} ms.*natural end ${natural} ms`),
    );
    expect(timeline(map, { view, end: natural }).duration).toBe(natural);
    expect(timeline(map, { view, end: natural + 100 }).duration).toBe(
      natural + 100,
    );
  },
);

test("server moments add the SVG namespace and values for every group hook", () => {
  const map = resolvedFixture();
  const svg = renderSvg(map, { moment: timeline(map).at(0) });
  expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  for (const name of [
    "layers",
    "edges",
    "nodes",
    "edge-labels",
    "badges",
    "token",
    "callouts",
  ])
    expect(svg).toContain(`<g data-map-${name}=""`);
});
