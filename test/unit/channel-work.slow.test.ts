import { expect, test } from "vitest";
import { dagreEngine } from "../../src/layout/dagre.js";
import { elkEngine } from "../../src/layout/elk.js";
import { check, layout } from "../../src/layout/index.js";
import { channelWork } from "./fixtures/channel-work.js";

test.each([dagreEngine, elkEngine])(
  "routes 100 required pins with $name",
  async (engine) => {
    const source = channelWork(100);
    const drawing = await layout(source, engine);
    expect(Object.keys(drawing.edges)).toEqual(Object.keys(source.edges));
    expect(
      check(source, drawing).constraints.every(
        (constraint) => constraint.holds,
      ),
    ).toBe(true);
  },
  30_000,
);
