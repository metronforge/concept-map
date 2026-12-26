import { expect, test, vi } from "vitest";
import { dagreEngine } from "../../src/layout/dagre.js";
import { layout } from "../../src/layout/index.js";
import { channelStepLimit } from "../../src/layout/route/channel-coupling.js";
import { channelWork } from "./fixtures/channel-work.js";

const steps = vi.hoisted(() => [] as number[]);
vi.mock(import("../../src/layout/route/channel-coupling.js"), async (load) => {
  const original = await load();
  return {
    ...original,
    consistentChannels: (routes) =>
      original.consistentChannels(routes, (count) => steps.push(count)),
  };
});

test.each([30, 60])(
  "routes %i fixed boxes within the deterministic search budget",
  async (n) => {
    steps.length = 0;
    const drawing = await layout(channelWork(n), dagreEngine);
    expect(Object.keys(drawing.nodes)).toHaveLength(n);
    expect(steps.length).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeLessThanOrEqual(channelStepLimit);
    expect(
      steps.reduce((total, count) => total + count, 0),
    ).toBeLessThanOrEqual(2 * channelStepLimit);
  },
);
