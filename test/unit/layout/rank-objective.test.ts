import { expect, test, vi } from "vitest";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { check, layout } from "../../../src/layout/index.js";
import * as objective from "../../../src/layout/math/objective-verifier.js";
import { SourceMapSchema } from "../../../src/schema.js";

test("rank keeps required pins when the independent cross-axis objective is refused", async () => {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "rank-objective",
    title: "Rank objective",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "B", layer: "main" },
    },
    edges: { e: { from: "a", to: "b" } },
    layout: {
      hints: [{ kind: "pin", strength: "required", node: "a", at: [130, 38] }],
    },
    scenarios: [
      { id: "s", label: "S", steps: [{ id: "p", title: "P", text: "" }] },
    ],
  });
  const verify = vi.spyOn(objective, "verifyObjectiveLower");
  try {
    const accepted = await layout(source, dagreEngine, { intent: false });
    expect(verify.mock.calls.map(([expected]) => expected.stage)).toEqual([
      "cross-x",
    ]);
    expect(verify.mock.results[0]?.value).toMatchObject({ kind: "checked" });
    verify.mockReturnValue({ kind: "rejected" });
    const refused = await layout(source, dagreEngine, { intent: false });
    expect(verify.mock.calls.map(([expected]) => expected.stage)).toEqual([
      "cross-x",
      "cross-x",
    ]);
    for (const drawing of [accepted, refused]) {
      const [x, y, width, height] = drawing.nodes.a.box;
      expect([x + width / 2, y + height / 2]).toEqual([130, 38]);
      expect(check(source, drawing).hard).toBe(0);
    }
    expect(accepted.nodes.b.box[0]).not.toEqual(refused.nodes.b.box[0]);
  } finally {
    verify.mockRestore();
  }
});
