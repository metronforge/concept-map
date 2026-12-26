import { expect, test } from "vitest";
import fixture from "../../fixtures/preferred-hint-routing.json" with { type: "json" };
import { check, layout, layoutNarrow } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { SourceMapSchema } from "../../../src/schema.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

test("Dagre returns a lane-valid drawing after refusing a preferred hint", async () => {
  const source = SourceMapSchema.parse(fixture);
  const reports: UnsupportedHint[] = [];
  const drawing = await layout(source, dagreEngine, {
    onUnsupportedHints: (items) => reports.push(...items),
  });
  expect(check(source, drawing).constraints[0]).toMatchObject({
    kind: "lanes",
    holds: true,
  });
  expect(reports).toEqual([
    expect.objectContaining({
      path: "layout.hints[0]",
      reason: "unsupported",
      conflicts: ["e0", "e4"],
      message: "rerouting would add crossings",
    }),
  ]);
});

test("ELK keeps the preferred relation on the issue map", async () => {
  const source = SourceMapSchema.parse(fixture);
  const drawing = await layout(source, elkEngine);
  expect(check(source, drawing).constraints).toContainEqual(
    expect.objectContaining({ path: "layout.hints[0]", holds: true }),
  );
});

test("a preferred relation can coexist with a free self-loop", async () => {
  const loop = { from: "n0", to: "n0" };
  const source = SourceMapSchema.parse({
    ...fixture,
    edges: { ...fixture.edges, loop },
    layout: {
      routing: "right-angled",
      hints: [...fixture.layout.hints, { kind: "free", edge: "loop" }],
    },
  });
  const width = 160;
  const drawing = await layoutNarrow(source, dagreEngine, width);
  expect(drawing?.edges.loop.path).toBeTruthy();
});

test("engine failures stay visible with a preferred relation", async () => {
  const cause = new Error("engine failed");
  const engine = {
    layout: async () => {
      throw cause;
    },
  };
  await expect(layout(fixture, engine)).rejects.toMatchObject({
    name: "EngineFailedError",
    cause,
  });
});
