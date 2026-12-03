import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema";
import { validateReferences } from "../../../src/schema/references";
import { layout, check } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { elkEngine } from "../../../src/layout/elk";

const map = SourceMapSchema.parse(
  JSON.parse(readFileSync("examples/relations/map.json", "utf8")),
);

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  test(`${name}: the relations example holds every stated relation`, async () => {
    validateReferences(map);
    const dropped: unknown[] = [];
    const resolved = await layout(map, engine, {
      onUnsupportedHints: (hints) => dropped.push(...hints),
    });
    const report = check(map, resolved);
    const stated = report.constraints.filter((c) =>
      ["relation", "align", "between", "equalSpacing"].includes(c.kind),
    );
    expect(dropped).toEqual([]);
    expect(stated.map((c) => [c.path, c.holds])).toEqual(
      map.layout!.hints.map((_, i) => [`layout.hints[${i}]`, true]),
    );
    expect(report.hard).toBe(0);
  });

test("preferred relations whose arrows cannot be routed are dropped, not fatal", async () => {
  const raw = JSON.parse(readFileSync("examples/relations/map.json", "utf8"));
  raw.edges.order.label = "order";
  const labelled = SourceMapSchema.parse(raw);
  const dropped: { path: string; reason?: string }[] = [];
  const resolved = await layout(labelled, dagreEngine, {
    onUnsupportedHints: (hints) => dropped.push(...hints),
  });
  const verdicts = check(labelled, resolved).constraints;
  for (const path of ["layout.hints[0]", "layout.hints[1]"])
    expect(verdicts.find((c) => c.path === path)?.holds).toBe(true);
  for (const hint of dropped) expect(hint.reason).toBe("unsupported");
});

test("routing fallback preserves checked contradiction reasons and paths", async () => {
  const raw = JSON.parse(readFileSync("examples/relations/map.json", "utf8"));
  raw.edges.order.label = "order";
  raw.layout.hints.push({
    kind: "relation",
    node: "receipt",
    side: "left",
    of: "cashier",
    gap: 48,
    strength: "preferred",
  });
  const labelled = SourceMapSchema.parse(raw);
  const dropped: import("../../../src/layout/types").UnsupportedHint[] = [];
  const resolved = await layout(labelled, dagreEngine, {
    onUnsupportedHints: (hints) => dropped.push(...hints),
  });
  expect(dropped.map((h) => [h.path, h.reason])).toEqual([
    ["layout.hints[5]", "contradiction"],
    ["layout.hints[4]", "unsupported"],
  ]);
  expect(dropped[0].conflicts).toEqual(
    expect.arrayContaining(["layout.hints[1]", "layout.hints[5]"]),
  );
  const verdicts = check(labelled, resolved).constraints;
  for (const path of ["layout.hints[2]", "layout.hints[3]"])
    expect(verdicts.find((c) => c.path === path)?.holds).toBe(true);
  expect(
    verdicts
      .filter((c) => c.strength === "required")
      .every((c) => c.holds === true),
  ).toBe(true);
});
