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

const laned = (hints: unknown[], direction: "down" | "right" = "down") =>
  SourceMapSchema.parse({
    format: 3,
    id: "laned",
    title: "Laned",
    direction,
    layers: { service: { label: "Service" } },
    lanes: {
      front: { label: "Front", layer: "service" },
      back: { label: "Back", layer: "service" },
    },
    nodes: {
      guest: { label: "Guest", layer: "service", lane: "front" },
      cashier: { label: "Cashier", layer: "service", lane: "front" },
      barista: { label: "Barista", layer: "service", lane: "back" },
      pickup: { label: "Pickup", layer: "service", lane: "back" },
    },
    edges: {
      order: { from: "guest", to: "cashier" },
      ticket: { from: "cashier", to: "barista" },
      serve: { from: "barista", to: "pickup" },
    },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "" }],
      },
    ],
    layout: { hints },
  });

for (const direction of ["down", "right"] as const)
  test(`${direction}: relations keep lanes and required pins`, async () => {
    const map = laned(
      [
        { kind: "pin", node: "guest", at: [100, 100], strength: "required" },
        {
          kind: "between",
          node: "barista",
          of: ["cashier", "pickup"],
          axes: [direction === "down" ? "y" : "x"],
          strength: "required",
        },
      ],
      direction,
    );
    const resolved = await layout(map, dagreEngine);
    const report = check(map, resolved);
    expect(
      report.constraints
        .filter((c) => c.strength === "required")
        .every((c) => c.holds !== false),
    ).toBe(true);
    const [front, back] = ["front", "back"].map((id) => {
      const l = resolved.lanes[id];
      return [l.x ?? 6, l.y, l.w ?? resolved.viewBox[0] - 12, l.h];
    });
    const cross = direction === "down" ? 1 : 0;
    for (const [lane, members] of [
      [front, ["guest", "cashier"]],
      [back, ["barista", "pickup"]],
    ] as const)
      for (const id of members) {
        const box = resolved.nodes[id].box;
        expect(box[cross]).toBeGreaterThanOrEqual(lane[cross]);
        expect(box[cross] + box[cross + 2]).toBeLessThanOrEqual(
          lane[cross] + lane[cross + 2],
        );
      }
  });

test("a relation against lane order is a contradiction naming the lane", async () => {
  const map = laned([
    {
      kind: "relation",
      node: "pickup",
      side: "above",
      of: "guest",
      strength: "required",
    },
  ]);
  const error = await layout(map, dagreEngine).catch((e: unknown) => e);
  expect(isStatedRelationsError(error)).toBe(true);
  if (!isStatedRelationsError(error)) return;
  expect(error.data.status).toBe("contradiction");
  expect(error.data.paths).toContain("layout.hints[0]");
  expect(error.data.paths.some((p) => p.startsWith("lanes."))).toBe(true);
});
