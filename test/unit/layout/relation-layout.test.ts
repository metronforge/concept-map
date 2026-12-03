import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema";
import {
  layout,
  check,
  isStatedRelationsError,
} from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { elkEngine } from "../../../src/layout/elk";

const source = (hints: unknown[], edges: Record<string, unknown> = {}) =>
  SourceMapSchema.parse({
    format: 3,
    id: "relations",
    title: "Relations",
    layers: { service: { label: "Service" } },
    nodes: Object.fromEntries(
      ["guest", "cashier", "barista", "pickup"].map((id) => [
        id,
        { label: id[0].toUpperCase() + id.slice(1), layer: "service" },
      ]),
    ),
    edges,
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "" }],
      },
    ],
    layout: { hints },
  });
const stated = (
  map: ReturnType<typeof source>,
  resolved: Parameters<typeof check>[1],
) =>
  check(map, resolved).constraints.filter((c) =>
    ["relation", "align", "between", "equalSpacing"].includes(c.kind),
  );

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  test(`${name}: required relations hold on the returned map`, async () => {
    const map = source(
      [
        {
          kind: "align",
          nodes: ["guest", "cashier", "barista"],
          same: "y",
          strength: "required",
        },
        {
          kind: "relation",
          node: "cashier",
          side: "right",
          of: "guest",
          gap: 40,
          exact: true,
          strength: "required",
        },
        {
          kind: "between",
          node: "cashier",
          of: ["guest", "barista"],
          axes: ["x"],
          strength: "required",
        },
        {
          kind: "relation",
          node: "pickup",
          side: "below",
          of: "cashier",
          strength: "required",
        },
      ],
      {
        order: { from: "guest", to: "cashier" },
        make: { from: "cashier", to: "barista" },
        serve: { from: "barista", to: "pickup" },
      },
    );
    const resolved = await layout(map, engine);
    expect(stated(map, resolved).map((v) => [v.path, v.holds])).toEqual([
      ["layout.hints[0]", true],
      ["layout.hints[1]", true],
      ["layout.hints[2]", true],
      ["layout.hints[3]", true],
    ]);
  });

test("contradicting required relations fail with a certificate", async () => {
  const map = source([
    {
      kind: "relation",
      node: "cashier",
      side: "right",
      of: "guest",
      gap: 40,
      exact: true,
      strength: "required",
    },
    {
      kind: "relation",
      node: "cashier",
      side: "right",
      of: "guest",
      gap: 80,
      strength: "required",
    },
  ]);
  const error = await layout(map, dagreEngine).catch((e: unknown) => e);
  expect(isStatedRelationsError(error)).toBe(true);
  if (!isStatedRelationsError(error)) return;
  expect(error.data.status).toBe("contradiction");
  expect([...error.data.paths].sort()).toEqual([
    "layout.hints[0]",
    "layout.hints[1]",
  ]);
  const rows = error.data.certificate?.rows ?? [];
  expect(rows.every((r) => r.origin === "authored")).toBe(true);
  expect(JSON.parse(JSON.stringify(error.data.certificate))).toEqual(
    error.data.certificate,
  );
});

test("a contradicted preferred relation is dropped and the rest is placed", async () => {
  const map = source([
    {
      kind: "relation",
      node: "cashier",
      side: "right",
      of: "guest",
      gap: 40,
      exact: true,
      strength: "required",
    },
    { kind: "relation", node: "cashier", side: "left", of: "guest" },
    { kind: "align", nodes: ["guest", "barista"], same: "y" },
  ]);
  const dropped: { path: string; reason?: string }[] = [];
  const resolved = await layout(map, dagreEngine, {
    onUnsupportedHints: (hints) => dropped.push(...hints),
  });
  expect(dropped.map((h) => [h.path, h.reason])).toEqual([
    ["layout.hints[1]", "contradiction"],
  ]);
  expect(stated(map, resolved).map((v) => v.holds)).toEqual([
    true,
    false,
    true,
  ]);
});

test("maps without stated relations keep their layout", async () => {
  const plain = source([]);
  const first = await layout(plain, dagreEngine);
  const again = await layout(plain, dagreEngine);
  expect(again).toEqual(first);
});
