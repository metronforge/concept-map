import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { check, checkHeadings, layout } from "../../../src/layout/index.js";
import { placeLabels } from "../../../src/layout/stages/label-placement.js";
import { ResolvedMapSchema, SourceMapSchema } from "../../../src/schema.js";

const lane = (label: string) => ({ label, layer: "a" });
const names = ["Kitchen", "Dispatcher", "Customer desk", "Bank"];

const maps = fc
  .record({
    direction: fc.constantFrom("right" as const, "down" as const),
    lanes: fc.integer({ min: 2, max: 4 }),
    nodes: fc.array(fc.nat(3), { minLength: 3, maxLength: 8 }),
    edges: fc.array(
      fc.tuple(
        fc.nat(7),
        fc.nat(7),
        fc.constantFrom("makeDough", "bake", "addToppings", "ok / found"),
      ),
      { minLength: 2, maxLength: 10 },
    ),
  })
  .map(({ direction, lanes, nodes, edges }) => {
    const pick = (i: number) => `n${i % nodes.length}`;
    const ids = nodes.map((_, i) => `n${i}`);
    return SourceMapSchema.parse({
      format: 3,
      id: "lanes",
      title: "Lanes",
      direction,
      layers: { a: { label: "A" } },
      lanes: Object.fromEntries(
        names.slice(0, lanes).map((name, i) => [`l${i}`, lane(name)]),
      ),
      nodes: Object.fromEntries(
        nodes.map((l, i) => [
          `n${i}`,
          { label: `Node ${i}`, layer: "a", lane: `l${l % lanes}` },
        ]),
      ),
      edges: Object.fromEntries(
        edges
          .filter(([from, to]) => pick(from) !== pick(to))
          .map(([from, to, label], i) => [
            `e${i}`,
            { from: pick(from), to: pick(to), label },
          ]),
      ),
      scenarios: [
        {
          id: "s",
          label: "S",
          steps: [
            { id: "a", title: "A", text: "A", show: ids, current: ["n0"] },
          ],
        },
      ],
    });
  });

/** A lane heading "Dispatcher" with a label drawn over it. */
function covered(room: boolean) {
  return ResolvedMapSchema.parse({
    format: 3,
    id: "covered",
    title: "Covered",
    viewBox: [room ? 400 : 100, room ? 160 : 24],
    layers: { a: { label: "A" } },
    lanes: { d: { label: "Dispatcher", layer: "a", y: 0, h: 30 } },
    nodes: {
      from: { label: "From", layer: "a", box: [12, 60, 60, 34] },
      to: { label: "To", layer: "a", box: [300, 60, 60, 34] },
    },
    edges: {
      bake: {
        from: "from",
        to: "to",
        path: "M72 77H300",
        label: { text: "bake", at: [30, 18] },
      },
    },
    measurement: {
      name: "test",
      labels: { bake: { width: 26, height: 12 } },
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "a", title: "A", text: "A", show: ["from", "to"] }],
      },
    ],
  });
}

test("a label leaves the heading of a lane", () => {
  const map = covered(true);
  expect(checkHeadings(map, map)).toMatchObject([
    { kind: "label", other: "bake", heading: { id: "d" } },
  ]);
  const placed = placeLabels(map);
  expect(checkHeadings(map, placed)).toEqual([]);
  expect(check(map, placed).hard).toBe(0);
});

test("without a free place the label stays on the drawing", () => {
  const map = covered(false);
  const placed = placeLabels(map);
  expect(checkHeadings(map, placed)).toHaveLength(1);
  expect(placed.edges.bake.label!.at[1]).toBeLessThan(24);
});

test.prop([maps], { seed: 581, numRuns: 60 })(
  "no label covers a heading, and this costs no other contact",
  async (map) => {
    const drawn = await layout(map, dagreEngine);
    expect(checkHeadings(map, drawn).map(({ kind }) => kind)).not.toContain(
      "label",
    );
    const blank = structuredClone(drawn);
    for (const lane of Object.values(blank.lanes)) lane.label = " ";
    const before = check(map, placeLabels(blank)).hard;
    expect(check(map, drawn).hard).toBeLessThanOrEqual(before);
  },
);
