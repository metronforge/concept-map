import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema, type SourceMap } from "../../../src/schema";
import { validateReferences } from "../../../src/schema/references";

type Key = string | number;
type Position = {
  keys: Key[];
  path: string;
  kind: string;
  recordKey?: boolean;
};
const inputs = fc.record({
  ids: fc.uniqueArray(fc.stringMatching(/^id_[a-z]{1,6}$/), {
    minLength: 1,
    maxLength: 3,
  }),
  missing: fc.stringMatching(/^missing_[a-z]{1,6}$/),
});

function generatedMap(ids: string[]): SourceMap {
  const record = <T>(value: (id: string) => T) =>
    Object.fromEntries(ids.map((id) => [id, value(id)]));
  return SourceMapSchema.parse({
    format: 3,
    id: "generated",
    title: "Generated references",
    layers: { main: { label: "Main" } },
    lanes: record(() => ({ label: "Lane", layer: "main" })),
    nodes: record((id) => ({ label: "Node", layer: "main", lane: id })),
    edges: record((id) => ({ from: id, to: id })),
    frames: record(() => ({ label: "Frame", showWith: ids })),
    callouts: record(() => ids),
    definitions: record(() => ({ term: "Term", text: "Definition" })),
    code: record(() => ({ title: "Code", lines: [] })),
    scenarios: ids.map((id) => ({
      id,
      label: "Scenario",
      nodeLabels: record(() => "Node label"),
      steps: ids.map((step) => ({
        id: step,
        title: "Step",
        text: "Step text",
        show: ids,
        current: ids,
        edges: ids,
        defs: ids,
        code: step,
      })),
      flow: ids.map((step) => ({ node: step, edge: step, step })),
      repeatBadges: ids.map((step) => ({ edge: step, step })),
    })),
    conceptScenario: ids[0],
    concepts: ids.map(() => ({
      label: "Concepts",
      layer: "main",
      items: ids.map((id) => ({
        definition: id,
        short: "Concept",
        nodes: ids,
        step: { scenario: id, step: id },
      })),
    })),
  });
}

// This inventory describes the input contract, independently of validator helpers.
function positions(ids: string[]): Position[] {
  const result: Position[] = [];
  const add = (keys: Key[], kind: string, list = false, recordKey = false) => {
    const reported = list ? keys.slice(0, -1) : keys;
    const path = reported
      .map((key, i) =>
        typeof key === "number" ? `[${key}]` : `${i ? "." : ""}${key}`,
      )
      .join("");
    result.push({ keys, path, kind, recordKey });
  };
  add(["conceptScenario"], "scenario");
  ids.forEach((id, i) => {
    add(["nodes", id, "lane"], "lane");
    for (const end of ["from", "to"]) add(["edges", id, end], "node");
    ids.forEach((_, j) => {
      add(["frames", id, "showWith", j], "node", true);
      add(["callouts", id, j], "node", true);
    });
    const s: Key[] = ["scenarios", i];
    ids.forEach((node, j) => {
      add([...s, "nodeLabels", node], "node", false, true);
      const step = [...s, "steps", j];
      for (const [field, kind] of [
        ["show", "node"],
        ["current", "node"],
        ["edges", "edge"],
        ["defs", "definition"],
      ])
        ids.forEach((_, k) => add([...step, field, k], kind, true));
      add([...step, "code"], "code");
      for (const [field, kind] of [
        ["node", "node"],
        ["edge", "edge"],
        ["step", "step"],
      ])
        add([...s, "flow", j, field], kind);
      for (const field of ["edge", "step"])
        add([...s, "repeatBadges", j, field], field);
      const c: Key[] = ["concepts", i, "items", j];
      add([...c, "definition"], "definition");
      ids.forEach((_, k) => add([...c, "nodes", k], "node", true));
      add([...c, "step", "scenario"], "scenario");
      add([...c, "step", "step"], "step");
    });
  });
  return result;
}

function inject(
  map: SourceMap,
  { keys, recordKey }: Position,
  missing: string,
) {
  let parent: unknown = map;
  for (const key of keys.slice(0, -1))
    parent = (parent as Record<Key, unknown>)[key];
  const record = parent as Record<Key, unknown>;
  const key = keys.at(-1)!;
  if (recordKey) {
    record[missing] = record[key];
    delete record[key];
  } else record[key] = missing;
}

test("every non-hint reference reports its exact path for generated IDs and positions", () => {
  fc.assert(
    fc.property(inputs, ({ ids, missing }) => {
      const valid = generatedMap(ids);
      expect(() => validateReferences(valid)).not.toThrow();
      for (const position of positions(ids)) {
        const broken = structuredClone(valid);
        inject(broken, position, missing);
        const path = position.recordKey
          ? position.path.slice(0, position.path.lastIndexOf(".") + 1) + missing
          : position.path;
        expect(() => validateReferences(broken)).toThrowError(
          new Error(`${path}: unknown ${position.kind} “${missing}”`),
        );
      }
      // Unknown-ID decision A=defined, B=absent: valid 10 vs dangling 11
      // isolates B; omitted optional 0- vs dangling 11 isolates A (masking).
      const omitted = structuredClone(valid);
      delete omitted.conceptScenario;
      for (const node of Object.values(omitted.nodes)) delete node.lane;
      for (const scenario of omitted.scenarios) {
        for (const step of scenario.steps) delete step.code;
        for (const hop of scenario.flow!) delete hop.edge;
      }
      for (const group of omitted.concepts)
        for (const concept of group.items) delete concept.step.scenario;
      expect(() => validateReferences(omitted)).not.toThrow();
    }),
  );
});
