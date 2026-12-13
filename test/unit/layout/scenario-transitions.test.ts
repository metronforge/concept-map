import fc from "fast-check";
import { expect, test } from "vitest";
import { validateReferences } from "../../../src/layout/index";
import { checkTransitions } from "../../../src/schema/transitions";
import { SourceMapSchema, type SourceMap } from "../../../src/schema";

type Step = Pick<
  SourceMap["scenarios"][number]["steps"][number],
  "current" | "edges" | "show"
>;

function graph(
  nodes: string[],
  edges: SourceMap["edges"],
  ...scenarios: Partial<Step>[][]
) {
  return SourceMapSchema.parse({
    format: 3,
    id: "walk",
    title: "Walk",
    layers: { main: { label: "Main" } },
    nodes: Object.fromEntries(
      nodes.map((id) => [id, { label: id, layer: "main" }]),
    ),
    edges,
    scenarios: scenarios.map((steps, i) => ({
      id: `walk${i}`,
      label: "Walk",
      steps: steps.map((step, j) => ({
        id: `visit${j}`,
        title: "Visit",
        text: "",
        ...step,
      })),
    })),
  });
}

const walk = fc
  .array(
    fc.record({
      vertex: fc.integer({ min: 0, max: 8 }),
      reverse: fc.boolean(),
    }),
    { minLength: 2, maxLength: 25 },
  )
  .map((visits) => {
    const nodes = visits.map(({ vertex }) => `n${vertex}`);
    const edges: SourceMap["edges"] = { other: { from: "x", to: "y" } };
    const steps = visits.map(({ reverse }, i) => {
      const [from, to] = reverse
        ? [nodes[i], nodes[i - 1]]
        : [nodes[i - 1], nodes[i]];
      if (i) edges[`e${i}`] = { from, to };
      return { current: [nodes[i]], edges: i ? [`e${i}`] : [] };
    });
    return graph([...nodes, "x", "y"], edges, steps);
  });

test("generated walks pass in either direction and a stray edge fails at its own step, even the first", () => {
  fc.assert(
    fc.property(walk, fc.nat(), (valid, n) => {
      const map = structuredClone(valid);
      expect(() => validateReferences(map)).not.toThrow();
      const steps = map.scenarios[0].steps;
      const i = n % steps.length;
      const j = steps[i].edges.push("other") - 1;
      expect(() => validateReferences(map)).toThrow(
        `scenarios[0].steps[${i}].edges[${j}]: scenario “walk0”, step “visit${i}”, rule 2: edge “other” (x → y)`,
      );
    }),
  );
});

test("a disconnected step inserted in a generated walk is a jump at that step alone", () => {
  fc.assert(
    fc.property(walk, fc.nat(), (valid, n) => {
      const map = structuredClone(valid);
      const steps = map.scenarios[0].steps;
      const i = 1 + (n % steps.length);
      steps.splice(i, 0, { ...steps[0], id: "jump", current: ["x"] });
      expect(() => validateReferences(map)).toThrow(
        new Error(
          `scenarios[0].steps[${i}].current: scenario “walk0”, step “jump”, rule 3: jump from [${steps[i - 1].current}] to [x]`,
        ),
      );
    }),
  );
});

test("an earlier current node or a newly shown node connects a step even through an unnamed edge", () => {
  const map = graph(
    ["a", "b", "c", "d", "e"],
    {
      ba: { from: "b", to: "a" },
      ca: { from: "c", to: "a" },
      de: { from: "d", to: "e" },
    },
    [
      { current: ["a"] },
      { current: ["b"] },
      { current: ["c"], edges: ["ca"] },
      { current: ["d"], show: ["e"] },
      { current: ["d"] },
      {},
    ],
  );
  expect(() => validateReferences(map)).not.toThrow();
});

test("two current endpoints satisfy rule 2 but need a connection to context under rule 3", () => {
  const map = graph(["a", "b", "c"], { bc: { from: "b", to: "c" } }, [
    { current: ["a"] },
    { current: ["b", "c"], edges: ["bc"] },
  ]);
  expect(() => validateReferences(map)).toThrow(
    new Error(
      "scenarios[0].steps[1].current: scenario “walk0”, step “visit1”, rule 3: jump from [a] to [b,c]",
    ),
  );
});

test("an earlier show and another scenario's visits do not enter context", () => {
  const map = graph(
    ["a", "b", "c"],
    { bc: { from: "b", to: "c" } },
    [{ current: ["b"] }],
    [
      { current: ["a"], show: ["b"] },
      { current: ["c"], edges: ["bc"] },
    ],
  );
  expect(() => validateReferences(map)).toThrow(
    new Error(
      [
        "scenarios[1].steps[1].edges[0]: scenario “walk1”, step “visit1”, rule 2: edge “bc” (b → c) must join a current node to the context or another current node",
        "scenarios[1].steps[1].current: scenario “walk1”, step “visit1”, rule 3: jump from [a] to [c]",
      ].join("\n"),
    ),
  );
});

test("the initial step needs a current endpoint for every named edge, even if it shows both ends", () => {
  const map = graph(["a", "b"], { ab: { from: "a", to: "b" } }, [
    { show: ["a", "b"], edges: ["ab"] },
  ]);
  expect(() => validateReferences(map)).toThrow(
    "scenarios[0].steps[0].edges[0]: scenario “walk0”, step “visit0”, rule 2: edge “ab” (a → b)",
  );
});

test("only the immediately preceding current nodes excuse a missing graph connection", () => {
  const map = graph(["a", "b"], {}, [
    { current: ["a", "b"] },
    { current: ["b"] },
    { current: ["a"] },
  ]);
  expect(() => validateReferences(map)).toThrow(
    "scenarios[0].steps[2].current: scenario “walk0”, step “visit2”, rule 3: jump from [b] to [a]",
  );
});

test("a frame endpoint uses its own ID, never its visibility trigger", () => {
  const map = graph(
    ["a", "trigger"],
    { link: { from: "a", to: "outer" } },
    [{ current: ["a"], show: ["trigger"], edges: ["link"] }],
    [{ current: ["a"], show: ["outer"], edges: ["link"] }],
  );
  const frames = { outer: { label: "Outer", showWith: ["trigger"] } };
  // Isolate the transition rule from the separate node-only list checks.
  const errors: string[] = [];
  checkTransitions({ ...map, frames }, errors);
  expect(errors).toEqual([
    expect.stringContaining(
      "scenarios[0].steps[0].edges[0]: scenario “walk0”, step “visit0”, rule 2: edge “link” (a → outer)",
    ),
  ]);
});

test("a dangling ID does not discard the other current nodes or hide later jumps", () => {
  const map = graph(
    ["a", "b", "c", "d"],
    { ab: { from: "a", to: "b" }, cd: { from: "c", to: "d" } },
    [
      { current: ["a", "missing"], edges: ["cd"] },
      { current: ["b"], edges: ["ab"] },
      { current: ["c"] },
    ],
  );
  expect(() => validateReferences(map)).toThrow(
    new Error(
      [
        "scenarios[0].steps[0].current: unknown node “missing”",
        "scenarios[0].steps[0].edges[0]: scenario “walk0”, step “visit0”, rule 2: edge “cd” (c → d) must join a current node to the context or another current node",
        "scenarios[0].steps[2].current: scenario “walk0”, step “visit2”, rule 3: jump from [b] to [c]",
      ].join("\n"),
    ),
  );
});
