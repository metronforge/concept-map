import { expect, test } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { check, layout } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";

test("book 2-4: a required pin is placed without new hard defects", async () => {
  const source = sketchSource(bookMaps().find((m) => m.id === "2-4")!.manual);
  const plain = structuredClone(source);
  plain.layout!.hints = [];
  const engineDrawing = await layout(plain, dagreEngine);
  source.layout!.hints = [
    { ...source.layout!.hints![0], strength: "required" },
  ];
  // The placement state moves the other boxes nearest the engine drawing,
  // so the pin adds no contact the engine drawing did not already have.
  const pinned = await layout(source, dagreEngine);
  const report = check(source, pinned);
  expect(report.constraints.every(({ holds }) => holds)).toBe(true);
  expect(report.hard).toBe(check(plain, engineDrawing).hard);
});
