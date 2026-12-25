import { expect, test, vi } from "vitest";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { measureLabel } from "../../../src/layout/measure.js";
import { check, layout } from "../../../src/layout/index.js";
import * as sketches from "../../../src/layout/relations/joint-placement.js";
import * as proposals from "../../../src/layout/relations/stated-solve.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

const unobservedHost = {
  name: "host-font",
  measure(...args: Parameters<typeof measureLabel>) {
    const size = measureLabel(...args);
    return {
      ...size,
      get width() {
        return size.width;
      },
    };
  },
};

// ADR 0034: whichever measurer produced the problem, the refused preference
// and the required relation contradict each other in the source rows alone.
test("an unqualified fallback preserves the required drawing and explains the refused preference", async () => {
  const source = exactSource(true);
  const relation = source.layout!.hints[3]!;
  if (relation.kind !== "relation") throw new Error("Expected a relation hint");
  source.layout!.hints = [
    { ...relation, gap: 32, exact: true },
    { ...relation, gap: 33, exact: true, strength: "preferred" },
  ];
  const dropped: UnsupportedHint[] = [];
  const result = await layout(source, dagreEngine, {
    intent: false,
    measureLabel: unobservedHost,
    onUnsupportedHints: (values) => dropped.push(...values),
  });
  expect(check(source, result).constraints[0]).toMatchObject({ holds: true });
  expect(dropped).toEqual([
    expect.objectContaining({
      path: "layout.hints[1]",
      reason: "contradiction",
      conflicts: ["layout.hints[0]", "layout.hints[1]"],
    }),
  ]);
});

test("the legacy producer cannot silently accept an unmet preferred relation", async () => {
  const source = exactSource(true);
  const relation = source.layout!.hints[3]!;
  if (relation.kind !== "relation") throw new Error("Expected a relation hint");
  source.layout!.hints = [
    { ...relation, gap: 32, exact: true },
    {
      ...relation,
      gap: 300,
      side: "below",
      exact: true,
      strength: "preferred",
    },
  ];
  const dropped: UnsupportedHint[] = [];
  const actual = proposals.placeStated;
  const proposal = vi
    .spyOn(proposals, "placeStated")
    .mockImplementation((input, accepted) =>
      actual(
        input,
        accepted.filter(({ strength }) => strength === "required"),
      ),
    );
  try {
    const drawing = await layout(source, dagreEngine, {
      intent: false,
      measureLabel: unobservedHost,
      onUnsupportedHints: (values) => dropped.push(...values),
    });
    const verdicts = check(source, drawing).constraints;
    expect(verdicts).toEqual([
      expect.objectContaining({ strength: "required", holds: true }),
      expect.objectContaining({ strength: "preferred", holds: false }),
    ]);
    expect(dropped).toEqual([
      expect.objectContaining({ path: "layout.hints[1]", reason: "undecided" }),
    ]);
  } finally {
    proposal.mockRestore();
  }
});

test("a standalone sketch cannot replace a new measured width using its old attachments", async () => {
  const source = exactSource();
  source.nodes.a.label = "A longer label that needs more width";
  source.layout!.hints = [
    { kind: "pin", node: "m", at: [180, 140], strength: "preferred" },
  ];
  const measured: number[][] = [];
  const engine = {
    ...dagreEngine,
    async place(input: Parameters<typeof dagreEngine.place>[0]) {
      measured.push(input.nodes.map(({ width }) => width));
      return dagreEngine.place(input);
    },
  };
  const produce = vi.spyOn(sketches, "jointSketchPlacement");
  try {
    const drawing = await layout(source, engine, { widthEm: 26 });
    expect(measured).toHaveLength(2);
    expect(measured[1]).not.toEqual(measured[0]);
    expect(Object.values(drawing.nodes).map(({ box }) => box[2])).toEqual(
      measured[1],
    );
    expect(produce).toHaveBeenCalledTimes(1);
    const [[, start]] = produce.mock.calls;
    expect(Object.values(start.nodes).map((box) => box[2])).toEqual(
      measured[1],
    );
  } finally {
    produce.mockRestore();
  }
});
