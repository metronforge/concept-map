import { expect, test, vi } from "vitest";
import { layout } from "../../../src/layout/index.js";
import * as proof from "../../../src/layout/math/proof.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

test("width re-entry proves repaired geometry against its fresh attachments", async () => {
  const map = exactSource(true);
  const hint = map.layout!.hints[3]!;
  if (hint.kind !== "relation") throw new Error("Expected relation fixture");
  map.layout!.hints = [{ ...hint, exact: true }];
  map.nodes.a!.label = "A longer label to grow with the measured text floor";
  const measured: number[] = [];
  const engine: LayoutEngine = {
    async layout({ nodes }) {
      const a = nodes.find(({ id }) => id === "a")!;
      measured.push(a.width);
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }) => [
            id,
            [
              id === "a" ? 0 : id === "m" ? a.width + 32 : 1400,
              0,
              width + (id === "a" && measured.length > 1 ? 12 : 0),
              height,
            ],
          ]),
        ),
        lanes: {},
        edges: {},
      };
    },
  };
  const verify = vi.spyOn(proof, "verify");
  try {
    const drawing = await layout(map, engine, { widthEm: 30, intent: false });
    expect(measured).toHaveLength(2);
    expect(measured[1]).toBeGreaterThan(measured[0]!);
    expect(drawing.nodes.a.box[2]).toBe(measured[1]);
    expect(drawing.nodes.m.box[0] - drawing.nodes.a.box[0]).toBe(
      measured[1]! + 32,
    );
    const models = verify.mock.calls
      .filter(([expected]) => expected.proposition === "nonempty")
      .map(([expected]) => expected.scope.model);
    expect(new Set(models).size).toBe(2);
  } finally {
    verify.mockRestore();
  }
});
