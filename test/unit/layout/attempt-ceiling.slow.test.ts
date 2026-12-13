import { expect, test, vi } from "vitest";
import {
  layout,
  layoutNarrow,
  LayoutBudgetError,
  LayoutError,
} from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";

// One engine placement and one required placement. Each preferred gap
// contradicts the same required rank, so each needs exactly one trial.
function preferences(count: number) {
  return {
    format: 3,
    id: "work",
    title: "Attempts",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "B", layer: "main" },
    },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "start", title: "Start", text: "", show: ["a", "b"] }],
      },
    ],
    layout: {
      hints: [
        { kind: "sameRank", strength: "required", nodes: ["a", "b"] },
        ...Array.from({ length: count }, (_, i) => ({
          kind: "relation",
          node: "b",
          of: "a",
          side: "below",
          gap: 64 + i,
          strength: "preferred",
        })),
      ],
    },
  };
}

test("the last allowed trial completes but one more stops before publishing the selection", async () => {
  const onUnsupportedHints = vi.fn();
  const options = { intent: false, onUnsupportedHints };
  const excess = layout(preferences(999), dagreEngine, options);
  await expect(excess).rejects.toBeInstanceOf(LayoutBudgetError);
  await expect(excess).rejects.toBeInstanceOf(LayoutError);
  await expect(excess).rejects.toMatchObject({
    kind: "layout-budget",
    data: { limit: 1000 },
  });
  expect(onUnsupportedHints).not.toHaveBeenCalled();

  const map = await layout(preferences(998), dagreEngine, options);
  expect(map.nodes.a.box[1]).toBe(map.nodes.b.box[1]);
  expect(onUnsupportedHints).toHaveBeenCalledTimes(1);
  expect(onUnsupportedHints.mock.calls[0][0]).toHaveLength(998);
});

test("a second width pass or narrow draw cannot restart the budget", async () => {
  const source = preferences(500);
  // A single draw needs 502 attempts. The two draws cannot both fit.
  await expect(
    layout(source, dagreEngine, { widthEm: 8 }),
  ).rejects.toBeInstanceOf(LayoutBudgetError);
  await expect(layoutNarrow(source, dagreEngine, 8)).rejects.toBeInstanceOf(
    LayoutBudgetError,
  );
});
