import { test, expect, vi } from "vitest";
import * as loader from "../../src/element/layout";
import { layout, layoutNarrow } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";
import { SourceMapSchema } from "../../src/schema";
import { resolveInput } from "../../src/element/input";
import { resolvedFixture } from "./fixtures/map";

const source = {
  format: 3,
  id: "queue",
  title: "Queue",
  direction: "right",
  layers: { service: { label: "Service" } },
  nodes: {
    guest: { label: "Guest", layer: "service" },
    staff: { label: "Staff", layer: "service" },
  },
  edges: { order: { from: "guest", to: "staff", label: "Order" } },
  scenarios: [
    {
      id: "normal",
      label: "Normal",
      steps: [
        {
          id: "order",
          title: "Order",
          text: "Order coffee",
          show: ["guest", "staff"],
          edges: ["order"],
        },
      ],
    },
  ],
};
for (const name of ["dagre", "elk"])
  test(`layout attribute resolves source geometry with ${name}`, async () => {
    const { map, narrowLayout } = await resolveInput(source, undefined, name);
    expect(map.nodes.staff.box[0]).toBeGreaterThan(map.nodes.guest.box[0]);
    expect(map.edges.order.path).toMatch(/^M/);
    const engine = name === "dagre" ? dagreEngine : elkEngine;
    const parsed = SourceMapSchema.parse(source);
    // The old single pass grows past the 1.5× cap at eight em.
    const pass = await layout(parsed, engine, { widthEm: 8 });
    expect(pass.viewBox.at(-2)!).toBeGreaterThan(map.viewBox.at(-2)! * 1.5);
    expect(await narrowLayout!(8)).toBeUndefined();
    const narrow = await narrowLayout!(18);
    expect(narrow).toEqual(await layoutNarrow(parsed, engine, 18));
    expect(narrow!.nodes.guest.box[2]).toBeGreaterThan(map.nodes.guest.box[2]);
    expect(await narrowLayout!(39)).toEqual(map);
  });
test("ready maps and callbacks bypass the layout attribute", async () => {
  const ready = await layout(source, dagreEngine);
  expect(await resolveInput(ready, undefined, "invalid")).toEqual({
    map: ready,
  });
  expect(await resolveInput(source, async () => ready, "invalid")).toEqual({
    map: ready,
  });
});
test("source maps need an explicit supported engine or callback", async () => {
  await expect(resolveInput(source)).rejects.toThrow("Source map needs layout");
  await expect(resolveInput(source, undefined, "invalid")).rejects.toThrow(
    'Unknown layout "invalid"',
  );
});

test("narrow resolution is lazy and retains the parsed source and chosen engine", async () => {
  const ready = resolvedFixture();
  const load = vi.spyOn(loader, "layoutWithEngine").mockResolvedValue(ready);
  try {
    const input = structuredClone(source);
    const resolved = await resolveInput(input, undefined, "elk");
    expect(load).toHaveBeenCalledTimes(1);
    const parsed = structuredClone(load.mock.calls[0][0]);
    input.nodes.guest.label = "Changed after mounting";
    const { signal } = new AbortController();
    expect(await resolved.narrowLayout!(23.5, signal)).toBe(ready);
    expect(load).toHaveBeenLastCalledWith(parsed, "elk", 23.5, signal);
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    load.mockRestore();
  }
});

test("built-in layout uses the element's signal for the initial drawing and the player's signal at each width", async () => {
  const abort = new AbortController();
  abort.abort();
  await expect(
    resolveInput(source, undefined, "dagre", abort.signal),
  ).rejects.toMatchObject({ name: "AbortError" });
  const { map, narrowLayout } = await resolveInput(source, undefined, "dagre");
  await expect(narrowLayout!(18, abort.signal)).rejects.toMatchObject({
    name: "AbortError",
  });
  await expect(
    loader.panelLayout(
      SourceMapSchema.parse(source),
      "dagre",
      8,
      map,
      abort.signal,
    ),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(await narrowLayout!(18, new AbortController().signal)).toBeDefined();
});
