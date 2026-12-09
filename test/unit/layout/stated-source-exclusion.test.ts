import { expect, test, vi } from "vitest";
import { layout } from "../../../src/layout/index.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import * as proof from "../../../src/layout/math/proof.js";
import { exactSource } from "./exact-source-fixture.js";

function incompatibleGaps() {
  const source = exactSource(true);
  const hint = source.layout!.hints[3]!;
  if (hint.kind !== "relation") throw new Error("Expected a relation");
  source.layout!.hints = [
    { ...hint, exact: true },
    { ...hint, exact: true, gap: 33 },
  ];
  return source;
}

const engine: LayoutEngine = {
  async layout({ nodes }) {
    return {
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [120 * i, 0, width, height],
        ]),
      ),
      edges: {},
      lanes: {},
    };
  },
};

test("a public source contradiction replays on the original full coordinate scope", async () => {
  const verify = vi.spyOn(proof, "verify");
  try {
    await expect(layout(incompatibleGaps(), engine)).rejects.toMatchObject({
      kind: "stated-relations",
      data: {
        status: "contradiction",
        paths: expect.arrayContaining(["layout.hints[0]", "layout.hints[1]"]),
      },
    });
    const call = verify.mock.calls.find(
      ([expected, candidate]) =>
        expected.proposition === "empty" &&
        (candidate as { rule?: string }).rule === "linear",
    );
    expect(call).toBeDefined();
    const [expected, candidate] = call!;
    expect(expected.scope.model.space.coordinates).toHaveLength(6);
    expect(expected.scope.branch.kind).toBe("true");
    expect(expected.scope.selection.kind).toBe("true");
    expect(candidate).toMatchObject({ scope: expected.scope });
  } finally {
    verify.mockRestore();
  }
});

test("a refused original-context replay cannot become a public contradiction", async () => {
  const original = proof.verify;
  const verify = vi
    .spyOn(proof, "verify")
    .mockImplementation((expected, candidate, budget) =>
      expected.proposition === "empty"
        ? { kind: "rejected" }
        : original(expected, candidate, budget),
    );
  try {
    await expect(layout(incompatibleGaps(), engine)).rejects.toMatchObject({
      kind: "stated-relations",
      data: { status: "undecided" },
    });
    expect(
      verify.mock.calls.some(([expected]) => expected.proposition === "empty"),
    ).toBe(true);
  } finally {
    verify.mockRestore();
  }
});
