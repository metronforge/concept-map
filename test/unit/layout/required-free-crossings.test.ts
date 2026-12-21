import { afterEach, expect, test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { check, layout } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import * as channel from "../../../src/layout/route/channel-free.js";
import * as screen from "../../../src/layout/screen-drawing.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

afterEach(() => vi.restoreAllMocks());

// With ac in the ranking, a is above c. Without it, b is between
// c and a, and routing ac around b crosses ba.
function source(strength: "required" | "preferred") {
  const edges = {
    ab: { from: "a", to: "b" },
    ba: { from: "b", to: "a" },
    cb: { from: "c", to: "b" },
    ac: { from: "a", to: "c" },
  };
  return SourceMapSchema.parse({
    format: 3,
    id: "free",
    title: "A free arrow",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work" },
      c: { label: "C", layer: "work" },
    },
    edges,
    layout: { hints: [{ kind: "free", edge: "ac", strength }] },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b", "c"],
            edges: Object.keys(edges),
          },
        ],
      },
    ],
  });
}

const exempt = {
  rule: "exempt",
  ids: ["constraint:layout.hints[0]: free (ac)"],
};

for (const engine of [elkEngine, dagreEngine]) {
  test(`${engine.name}: a required free arrow may cross another arrow`, async () => {
    const decide = vi.spyOn(screen, "screenDrawing");
    const map = source("required");
    const result = await layout(map, engine, { intent: false, widthEm: 39 });
    const report = check(map, result);
    expect(report.hard).toBe(0);
    expect(report.crossings).toEqual({ count: 1, pairs: [["ba", "ac"]] });
    expect(report.constraints[0].holds).toBeNull();
    expect(decide).toHaveReturnedWith(
      expect.objectContaining({
        safe: true,
        reasons: expect.arrayContaining([exempt]),
      }),
    );
  });

  test(`${engine.name}: a new box contact still rejects the required free arrow`, async () => {
    // Move the vertical section of the free route just inside b.
    const route = channel.routeFree;
    vi.spyOn(channel, "routeFree").mockImplementation((...args) => {
      const result = route(...args)!;
      const [x, , width] = result.nodes.b;
      const points = result.edges.ac.points;
      points[2][0] = points[3][0] = points[2][0] < x ? x + 2 : x + width - 2;
      return result;
    });
    const decide = vi.spyOn(screen, "screenDrawing");
    await expect(
      layout(source("required"), engine, { intent: false }),
    ).rejects.toMatchObject({
      name: "ResultRejectedError",
      constraint: "free",
      message: expect.stringContaining("free routing failed for ac"),
    });
    expect(decide.mock.results[0].value).toMatchObject({
      safe: false,
      reasons: expect.arrayContaining([
        exempt,
        { rule: "new", ids: ['contact["line:ac","node:b"]'] },
      ]),
    });
  });

  test(`${engine.name}: a preferred free arrow still loses to fewer crossings`, async () => {
    const map = source("preferred");
    const dropped: UnsupportedHint[] = [];
    const result = await layout(map, engine, {
      intent: false,
      onUnsupportedHints: (hints) => dropped.push(...hints),
    });
    expect(check(map, result).crossings.count).toBe(0);
    expect(dropped).toMatchObject([
      {
        edge: "ac",
        message: "free routing would add crossings",
        conflicts: ["ba", "ac"],
      },
    ]);
  });
}
