import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ResolvedMapSchema, type ResolvedMap } from "../../../../src/schema.js";
import { check, layout } from "../../../../src/layout/index.js";
import { dagreEngine } from "../../../../src/layout/dagre.js";
import { placeNumbers } from "../../../../src/layout/stages/number-placement.js";

const book = (id: string) =>
  ResolvedMapSchema.parse(
    (
      JSON.parse(readFileSync("test/fixtures/book-maps.json", "utf8")) as {
        id: string;
        map: unknown;
      }[]
    ).find((m) => m.id === id)!.map,
  );

/** Edges whose numbers only one scenario shows. */
function onlyIn(map: ResolvedMap, scenario: number) {
  const used = map.scenarios.map(
    (s) => new Set(s.steps.flatMap((step) => step.edges)),
  );
  return Object.keys(map.edges).filter(
    (id) =>
      map.edges[id]!.badge &&
      used[scenario]!.has(id) &&
      used.every((set, i) => i === scenario || !set.has(id)),
  );
}

const stepContacts = (map: ResolvedMap) =>
  check(map, map).steps.steps.map(({ a, b, when }) => ({ a, b, when }));

it("numbers of two scenarios on one spot do not cover each other", () => {
  const map = book("0-1");
  const [first] = onlyIn(map, 0);
  const [second] = onlyIn(map, 1);
  map.edges[second!]!.badge = [...map.edges[first!]!.badge!];
  const pairs = stepContacts(map).filter(
    ({ a, b }) =>
      [a, b].includes(`step:${first}`) && [a, b].includes(`step:${second}`),
  );
  expect(pairs).toEqual([]);
});

it("numbers painted in one state still cover each other, with that state", () => {
  const map = book("0-1");
  const [first] = onlyIn(map, 0);
  const scenario = map.scenarios[0]!;
  const other = scenario.steps
    .flatMap((step) => step.edges)
    .find((id) => id !== first && map.edges[id]!.badge)!;
  map.edges[other]!.badge = [...map.edges[first!]!.badge!];
  const pair = stepContacts(map).find(
    ({ a, b }) =>
      [a, b].includes(`step:${first}`) && [a, b].includes(`step:${other}`),
  );
  expect(pair?.when?.scenario).toBe(scenario.id);
});

it("placement leaves a number where only another scenario's number is", async () => {
  const source = JSON.parse(readFileSync("examples/coffee/map.json", "utf8"));
  const map = await layout(source, dagreEngine);
  const [first] = onlyIn(map, 0);
  const [second] = onlyIn(map, 1);
  map.edges[second!]!.badge = [...map.edges[first!]!.badge!];
  const placed = placeNumbers(map);
  expect(placed.edges[first!]!.badge).toEqual(map.edges[first!]!.badge);
  expect(placed.edges[second!]!.badge).toEqual(map.edges[second!]!.badge);
});
