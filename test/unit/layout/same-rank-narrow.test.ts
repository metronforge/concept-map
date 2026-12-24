import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { layout, check, fontTableMeasurer } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { atWidth } from "../../../src/layout/width.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

function source(strength: "preferred" | "required") {
  const ids = ["start", "quick", "prepare", "finish"];
  return SourceMapSchema.parse({
    format: 3,
    id: "narrow-ranks",
    title: "Narrow outcomes",
    direction: "right",
    layers: { work: { label: "Work" } },
    nodes: Object.fromEntries(
      ids.map((id) => [id, { label: id, layer: "work" }]),
    ),
    edges: {
      quick: { from: "start", to: "quick", label: "X" },
      prepare: { from: "start", to: "prepare" },
      finish: { from: "prepare", to: "finish" },
    },
    layout: {
      hints: [{ kind: "sameRank", nodes: ["quick", "finish"], strength }],
    },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "all",
            title: "All",
            text: "",
            show: ids,
            edges: ["quick", "prepare", "finish"],
          },
        ],
      },
    ],
  });
}

// Shorter labels give a clean routing refusal at 7 em and a clear rank at 8.
test.each([
  [7, true, false],
  [8, true, true],
  [12, false, true],
] as const)(
  "preferred rank at %i em (short labels %s, honoured %s)",
  async (widthEm, short, honoured) => {
    const map = source("preferred");
    if (short)
      for (const node of Object.values(map.nodes))
        node.label = node.label.slice(0, 2);
    const plain = structuredClone(map);
    plain.layout.hints = [];
    const options = { widthEm, intent: false };
    const before = await layout(plain, dagreEngine, options);
    expect(
      check(plain, before, {
        measureLabel: atWidth(fontTableMeasurer, before, widthEm),
      }).hard,
    ).toBe(0);
    const calls: (readonly UnsupportedHint[])[] = [];
    const after = await layout(map, dagreEngine, {
      ...options,
      onUnsupportedHints: (h) => calls.push(h),
    });
    expect(calls).toEqual(
      honoured
        ? []
        : [
            [
              expect.objectContaining({
                reason: "unsupported",
                conflicts: ["quick"],
              }),
            ],
          ],
    );
    const textSize = after.viewBox.at(-2)! / widthEm;
    expect(textSize).toBeGreaterThan(10.5);
    const report = check(map, after, { textSize });
    expect(report.constraints).toMatchObject([
      { kind: "sameRank", holds: honoured },
    ]);
    expect(after.nodes.quick.box[0] === after.nodes.finish.box[0]).toBe(
      honoured,
    );
    expect(report.hard).toBe(0);
    expect(
      check(map, after, {
        measureLabel: atWidth(fontTableMeasurer, after, widthEm),
      }).hard,
    ).toBe(0);
  },
);

test("refuses the 8 em drawing rather than dropping a required rank", async () => {
  await expect(
    layout(source("required"), dagreEngine, { widthEm: 8, intent: false }),
  ).rejects.toMatchObject({
    kind: "result-rejected",
    constraint: "sameRank",
  });
});

test("required groups survive final narrow refinement at 9.5 em", async () => {
  const map = source("required");
  const after = await layout(map, dagreEngine, { widthEm: 9.5, intent: false });
  expect(after.nodes.quick.box[0]).toBe(after.nodes.finish.box[0]);
  const report = check(map, after, {
    measureLabel: atWidth(fontTableMeasurer, after, 9.5),
  });
  expect(report.hard).toBe(0);
  expect(report.constraints.every(({ holds }) => holds)).toBe(true);
});
