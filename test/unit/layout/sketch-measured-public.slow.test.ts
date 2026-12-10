import { expect, test, vi } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { buildProblem } from "../../../src/layout/build-problem.js";
import {
  layout,
  check,
  isResultRejectedError,
} from "../../../src/layout/index.js";
import { measureLabel } from "../../../src/layout/measure.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { sketchChoices } from "../../../src/layout/finish-sketch.js";
import * as joint from "../../../src/layout/relations/joint-placement.js";
import * as objectives from "../../../src/layout/math/objective-verifier.js";
import * as proof from "../../../src/layout/math/proof.js";
import { exactSource } from "./exact-source-fixture.js";

const sample = () =>
  sketchSource(bookMaps().find(({ id }) => id === "2-4")!.manual);

const inflated = {
  ...dagreEngine,
  async place(input: Parameters<typeof dagreEngine.place>[0]) {
    return dagreEngine.place({
      ...input,
      nodes: input.nodes.map((node) => ({ ...node, width: node.width + 2 })),
    });
  },
};

test("preferred sketch cannot restore pre-verification inflated geometry in a composed request", async () => {
  const source = sample();
  source.layout.hints.push({
    kind: "relation",
    node: "result",
    of: "call",
    side: "below",
    gap: 0,
    exact: false,
    strength: "required",
  });
  const problem = buildProblem(source, measureLabel);
  const replay = vi.spyOn(proof, "verify");
  const candidate = await (async () => {
    try {
      const placed = await layout(source, inflated);
      expect(
        replay.mock.calls.some(
          ([expected]) => expected.proposition === "nonempty",
        ),
      ).toBe(true);
      return placed;
    } finally {
      replay.mockRestore();
    }
  })();
  expect(check(source, candidate).hard).toBe(0);
  const changed = problem.nodes
    .filter((node) => node.width !== candidate.nodes[node.id].box[2])
    .map((n) => n.id);
  expect(changed).toEqual([]);
  expect(sketchChoices.get(candidate)).toEqual({
    variant: "existing",
    reason: "measurement-boundary",
  });
});

test("an uncomposed sketch refuses changed attachments before joint solving", async () => {
  const solve = vi.spyOn(joint, "jointSketchPlacement");
  try {
    const refusal = await layout(sample(), inflated).catch(
      (error: unknown) => error,
    );
    expect(isResultRejectedError(refusal)).toBe(true);
    expect(solve).not.toHaveBeenCalled();
    const ordinary = await layout(sample(), dagreEngine);
    expect(sketchChoices.get(ordinary)?.variant).toBe("joint");
  } finally {
    solve.mockRestore();
  }
});

test("an issued sketch requires D's conditional lower bound before publishing the joint drawing", async () => {
  const lower = vi.spyOn(objectives, "verifyObjectiveLower");
  try {
    const source = sample();
    const qualified = await layout(source, dagreEngine);
    expect(sketchChoices.get(qualified)?.variant).toBe("joint");
    expect(lower.mock.calls).toHaveLength(1);
    const [[expected]] = lower.mock.calls;
    expect(expected.scope.domain.kind).toBe("rational");
    expect(expected.scope.branch.kind).toBe("and");
    expect(expected.stage).toBe("joint-sketch");
    lower.mockReturnValue({ kind: "rejected" });
    const refused = await layout(source, dagreEngine);
    expect(sketchChoices.get(refused)?.variant).toBe("existing");
    expect(lower.mock.calls).toHaveLength(2);
  } finally {
    lower.mockRestore();
  }
});

test("the composed narrow drawing does not replay a natural sketch start", async () => {
  const source = exactSource(true);
  const required = source.layout!.hints.find(
    ({ kind }) => kind === "relation",
  )!;
  source.layout!.hints = [
    { kind: "pin", node: "m", at: [180, 140], strength: "preferred" },
    required,
  ];
  source.nodes.a.label = "A longer label that needs more width";
  const measured: number[][] = [];
  const placer = {
    ...dagreEngine,
    async place(input: Parameters<typeof dagreEngine.place>[0]) {
      measured.push(input.nodes.map(({ width }) => width));
      return dagreEngine.place(input);
    },
  };
  const resolved = await layout(source, placer, { widthEm: 30 });
  expect(measured).toHaveLength(2);
  expect(measured[0]).not.toEqual(measured[1]);
  expect(sketchChoices.get(resolved)).toEqual({
    variant: "existing",
    reason: "measurement-boundary",
  });
  expect(check(source, resolved).constraints.at(-1)?.holds).toBe(true);
});
