import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import { planFlow, reducedFlow } from "../../src/model/flow.js";
import { timeline } from "../../src/timeline/index.js";
import { measurePath } from "../../src/timeline/measure.js";
import { resolvedFixture } from "./fixtures/map.js";

test.prop([
  fc.array(
    fc.record({
      distance: fc.integer({ min: 20, max: 1000 }),
      fail: fc.boolean(),
    }),
    { minLength: 1, maxLength: 8 },
  ),
  fc.integer({ min: 25, max: 4800 }),
  fc.boolean(),
])(
  "random hops stay within their steps, and move continuously at the scaled plan's speed",
  (entries, interval, all) => {
    const map = resolvedFixture(),
      story = map.scenarios[0];
    const original = story.steps[0],
      originalHop = story.flow![0];
    story.steps = entries.map((_, i) => ({ ...original, id: `step-${i}` }));
    story.flow = entries.map(({ fail }, i) => ({
      ...originalHop,
      node: i % 2 ? "b" : "a",
      step: story.steps[i].id,
      fail,
    }));
    story.flow.push({ ...story.flow.at(-1)!, fail: false });
    const sum = entries.reduce((n, { distance }) => n + distance, 0);
    map.nodes.a.box = [0, 0, 10, 10];
    map.nodes.b.box = [sum, 0, 10, 10];
    const starts = Object.fromEntries(
      story.steps.map(({ id }, i) => [id, interval * i]),
    );
    const line = timeline(map, {
      starts,
      end: interval * entries.length,
      view: all ? "all" : "step",
    });
    const plan = planFlow(map, 0, { length: () => 0 });
    for (const [i, span] of line.steps.entries()) {
      expect(line.at(span.end).hops).toBeGreaterThanOrEqual(i + 1);
      const hop = plan.hops[i];
      const first = i ? hop.startSegment : 0;
      const last =
        plan.hops[i + 1]?.step === i ? plan.hops[i + 1].segment : hop.segment;
      const length = plan.segments
        .slice(first, last + 1)
        .reduce((n, segment) => n + segment.duration, 0);
      const speed = 0.28 / Math.min(1, interval / length);
      const times = [0, 0.1, 0.3, 0.6, 0.9, 0.999].map(
        (f) => span.start + interval * f,
      );
      const dots = times.map((time) => line.at(time).dot!);
      for (let j = 1; j < times.length; j++)
        expect(Math.abs(dots[j].x - dots[j - 1].x)).toBeLessThanOrEqual(
          speed * (times[j] - times[j - 1]) + 1e-6,
        );
    }
    if (all) {
      const { trail, visited, failed, lastStep } = reducedFlow(map, 0);
      expect(line.at(line.duration)).toMatchObject({
        trail,
        visited,
        failed,
        state: { step: lastStep },
      });
    }
  },
);

test("whole-map playback retains hop order and timing, including reversed arrows", () => {
  const map = resolvedFixture();
  const story = map.scenarios[0];
  story.flow![0].step = story.steps[1].id;
  story.flow![1].step = story.steps[0].id;
  story.flow![1].reverse = true;
  const measure = measurePath(map.edges.ab.path);
  const plan = planFlow(map, 0, { length: () => measure.length });
  const line = timeline(map, { view: "all" });
  expect(line.duration).toBe(
    plan.segments.reduce((sum, s) => sum + s.duration, 0),
  );
  const i = plan.segments.findIndex((s) => s.type === "travel");
  const start = plan.segments
    .slice(0, i)
    .reduce((n, { duration }) => n + duration, 0);
  const [x, y] = measure.at(0.75);
  expect(line.at(start + plan.segments[i].duration / 4)).toMatchObject({
    dot: { x, y },
    trail: ["ab"],
  });
  expect(() => timeline(map)).toThrow(/Hop 2.*end.*start/);
  expect(() =>
    timeline(map, { view: "all", starts: { start: 1, end: 2 } }),
  ).toThrow(/Hop 2.*end.*start/);
});
