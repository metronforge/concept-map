import { expect, test, vi } from "vitest";
import type { LayoutEngine } from "../../../src/layout/types.js";

const seen = vi.hoisted(() => ({
  prepared: 0,
  legacy: 0,
  checked: [] as number[],
  reject: false,
  hintChecks: 0,
}));
vi.mock("../../../src/layout/stated-source-authority.js", async (original) => {
  const real =
    await original<
      typeof import("../../../src/layout/stated-source-authority.js")
    >();
  return {
    ...real,
    prepareStatedSource(...args: Parameters<typeof real.prepareStatedSource>) {
      seen.prepared++;
      const result = real.prepareStatedSource(...args);
      if (!result) return result;
      return {
        ...result,
        reuse(proposal: Parameters<typeof result.reuse>[0]) {
          const verified = !seen.reject && result.reuse(proposal);
          if (verified) seen.checked.push(proposal.nodes.b[0]);
          return verified;
        },
      };
    },
  };
});
vi.mock("../../../src/layout/same-rank.js", async (original) => {
  const real =
    await original<typeof import("../../../src/layout/same-rank.js")>();
  return {
    ...real,
    alignSameRank(...args: Parameters<typeof real.alignSameRank>) {
      seen.legacy++;
      return real.alignSameRank(...args);
    },
  };
});

vi.mock("../../../src/layout/stages/hints.js", async (original) => {
  const real =
    await original<typeof import("../../../src/layout/stages/hints.js")>();
  return {
    ...real,
    checkHints(...args: Parameters<typeof real.checkHints>) {
      seen.hintChecks++;
      return real.checkHints(...args);
    },
  };
});

function map() {
  return {
    format: 3,
    id: "pinned",
    title: "Pinned",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "B", layer: "main" },
    },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 18], strength: "required" },
        { kind: "pin", node: "b", at: [158, 18], strength: "required" },
        { kind: "sameRank", nodes: ["a", "b"], strength: "required" },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["a", "b"] }],
      },
    ],
  };
}

function proposer(
  widthExtra = 0,
  inspect?: () => void,
  spacing = 128,
): LayoutEngine {
  return {
    async layout({ nodes }) {
      inspect?.();
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }, i) => [
            id,
            [spacing * i, 0, width + widthExtra, height] as const,
          ]),
        ),
        edges: {},
        lanes: {},
      };
    },
  };
}

test("an exactly pinned same-rank proposal consumes the pre-engine source authority", async () => {
  const { check, layout } = await import("../../../src/layout/index.js");
  const { SourceMapSchema } = await import("../../../src/schema.js");
  const source = SourceMapSchema.parse(map());
  const drawing = await layout(
    source,
    proposer(0, () => expect(seen.prepared).toBe(1)),
  );
  expect(seen.legacy).toBe(0);
  expect(drawing.nodes.a.box).toEqual([0, 0, 60, 36]);
  expect(drawing.nodes.b.box).toEqual([128, 0, 60, 36]);
  expect(check(source, drawing).hard).toBe(0);
});

test("a changed engine width keeps the established same-rank fallback", async () => {
  const { layout } = await import("../../../src/layout/index.js");
  const before = { ...seen };
  const drawing = await layout(map(), proposer(2));
  expect(seen.prepared - before.prepared).toBe(1);
  expect(seen.legacy - before.legacy).toBe(1);
  expect(drawing.nodes.a.box).toEqual([-1, 0, 62, 36]);
  expect(drawing.nodes.b.box).toEqual([127, 0, 62, 36]);
});

test("a valid same-rank proposal with an unpinned coordinate keeps graph selection", async () => {
  const { layout } = await import("../../../src/layout/index.js");
  const source = map();
  source.layout.hints.splice(1, 1);
  const before = { ...seen };
  const drawing = await layout(source, proposer(0, undefined, 70));
  expect(seen.prepared - before.prepared).toBe(1);
  expect(seen.checked.at(-1)).toBe(92);
  expect(seen.legacy - before.legacy).toBe(1);
  expect(drawing.nodes.a.box).toEqual([0, 0, 60, 36]);
  expect(drawing.nodes.b.box).toEqual([92, 0, 60, 36]);
  const usedChecks = seen.hintChecks - before.hintChecks;
  const beforeFallback = { ...seen };
  seen.reject = true;
  try {
    expect(await layout(source, proposer(0, undefined, 70))).toEqual(drawing);
    expect(seen.hintChecks - beforeFallback.hintChecks).toBeGreaterThan(
      usedChecks,
    );
  } finally {
    seen.reject = false;
  }
});

test("a half-tick pin retains the graph diagnostic without checked membership", async () => {
  const { layout } = await import("../../../src/layout/index.js");
  const source = map();
  source.layout.hints.splice(1, 1);
  source.layout.hints[0]!.at![0] += 1 / 128;
  const checked = seen.checked.length;
  await expect(layout(source, proposer(0, undefined, 70))).rejects.toThrow(
    "Anchor positions must lie on the exact 1/64 grid",
  );
  expect(seen.checked).toHaveLength(checked);
});
