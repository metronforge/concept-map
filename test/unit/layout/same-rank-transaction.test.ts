import { expect, test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { check, layout } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import * as trials from "../../../src/layout/math/revision-trial.js";
import type { Scope } from "../../../src/layout/math/scope.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { laneSource } from "./lane-rank-fixture.js";

function observeTrials() {
  const create = trials.createRevisionSlot;
  const scopes: Scope[] = [];
  const publications: Scope[] = [];
  const rewinds: {
    before: Scope;
    after: Scope;
    spent: number;
    afterSpent: number;
  }[] = [];
  const observer = vi
    .spyOn(trials, "createRevisionSlot")
    .mockImplementation((base) => {
      const slot = create(base);
      return {
        ...slot,
        begin(budget) {
          const opened = slot.begin(budget);
          if (opened.kind !== "allowed") return opened;
          const trial = opened.value;
          return {
            ...opened,
            value: {
              ...trial,
              selectScope(scope) {
                const check = trial.selectScope(scope);
                if (check.kind === "allowed") scopes.push(scope);
                return check;
              },
              rollback() {
                const before = trial.current();
                const spent = budget.snapshot().settledSpent.work;
                const rolledBack = trial.rollback();
                if (rolledBack)
                  rewinds.push({
                    before,
                    after: trial.current(),
                    spent,
                    afterSpent: budget.snapshot().settledSpent.work,
                  });
                return rolledBack;
              },
              publish(scope) {
                const check = trial.publish(scope);
                if (check.kind === "allowed") publications.push(scope);
                return check;
              },
            },
          };
        },
      };
    });
  return { scopes, publications, rewinds, observer };
}

test("standalone same-rank publishes its independently checked preferred scope", async () => {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "rank-trial",
    title: "Rank trial",
    layers: { l: { label: "L" } },
    nodes: { a: { label: "A", layer: "l" }, b: { label: "B", layer: "l" } },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 18], strength: "required" },
        { kind: "sameRank", nodes: ["a", "b"], strength: "preferred" },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "show", title: "Show", text: "", show: ["a", "b"] }],
      },
    ],
  });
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
  const { scopes, publications, observer } = observeTrials();
  try {
    const result = await layout(source, engine);
    expect(result.nodes.a.box[1]).toBe(result.nodes.b.box[1]);
    expect(scopes).toHaveLength(1);
    expect(publications).toHaveLength(1);
    expect(publications[0]).toBe(scopes[0]);
    expect(scopes[0]!.model.ledger.groups.map(({ id }) => id)).toEqual([
      "layout.hints[0]",
    ]);
    expect(scopes[0]!.selection.kind).toBe("and");
  } finally {
    observer.mockRestore();
  }
});

test.each(["down", "right"] as const)(
  "free-arrow rank trial in %s rolls back without refund",
  async (direction) => {
    const source = laneSource(direction, true);
    source.layout.hints[0].strength = "preferred";
    source.layout.hints.unshift({
      kind: "free",
      strength: "preferred",
      edge: "prepare",
    });
    const dropped = vi.fn();
    const { scopes, publications, rewinds, observer } = observeTrials();
    try {
      const drawing = await layout(source, dagreEngine, {
        intent: false,
        onUnsupportedHints: dropped,
      });
      expect(check(source, drawing).hard).toBe(0);
      if (direction === "right")
        expect(drawing.nodes.finish.box[0]).toBe(423.859375);
      const withoutPreference = structuredClone(source);
      withoutPreference.layout.hints.pop();
      const base = await layout(withoutPreference, dagreEngine, {
        intent: false,
      });
      expect(drawing.nodes).toEqual(base.nodes);
      expect(drawing.edges).toEqual(base.edges);
      expect(scopes).toHaveLength(1);
      expect(publications).toEqual([]);
      expect(rewinds).toHaveLength(1);
      const [{ before, after, spent, afterSpent }] = rewinds;
      expect(before).toBe(scopes[0]);
      expect(after.selection.kind).toBe("true");
      expect(after.domain).toBe(before.domain);
      expect(after.model).toBe(before.model);
      expect(afterSpent).toBe(spent);
      expect(spent).toBeGreaterThan(0);
      expect(dropped.mock.calls[0]?.[0]).toEqual([
        expect.objectContaining({
          path: "layout.hints[1]",
          reason: "contradiction",
        }),
      ]);
    } finally {
      observer.mockRestore();
    }
  },
);
