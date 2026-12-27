import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { renderSvg } from "../../src/render/svg.js";
import { timeline } from "../../src/timeline/index.js";
import { viewport } from "../../src/schema/viewport.js";
import { exampleDrawings } from "./example-drawings.js";

const run = promisify(execFile);

test("a strict XML parser reads example frames in both views", async ({
  page,
}) => {
  const frames = (await exampleDrawings()).flatMap(({ file, map }) =>
    (["step", "all"] as const).map((view) => {
      const line = timeline(map, { view });
      return {
        name: file + " " + view,
        svg: renderSvg(map, { moment: line.at(0) }),
      };
    }),
  );
  const errors = await page.evaluate((frames) => {
    const parser = new DOMParser();
    return frames.flatMap(({ name, svg }) => {
      const doc = parser.parseFromString(svg, "image/svg+xml");
      return doc.querySelector("parsererror") ||
        doc.documentElement.namespaceURI !== "http://www.w3.org/2000/svg" ||
        !doc.querySelector(".node")
        ? [name]
        : [];
    });
  }, frames);
  expect(errors).toEqual([]);
});

test("an exported SVG opens as a file and draws the nodes and dot", async ({
  page,
  browserName,
}, info) => {
  test.skip(browserName !== "chromium", "Chromium file rendering");
  const output = info.outputPath("svg");
  await frames(output, "0");
  await page.goto(pathToFileURL(join(output, "frame-000000.svg")).href);
  await expect(page.locator("parsererror")).toHaveCount(0);
  expect(await page.locator("svg .node").count()).toBeGreaterThan(0);
  await expect(page.locator(".token")).toBeVisible();
  expect(await painted(page, await page.screenshot())).toBe(true);
});

test("the exporter paints three distinct PNG files at twice the viewBox size", async ({
  page,
  browserName,
}, info) => {
  test.skip(browserName !== "chromium", "Chromium frame export");
  const output = info.outputPath("png");
  await frames(output, "--png", "0", "32", "73");
  const { map } = (await exampleDrawings()).find(
    ({ file }) => file === "examples/agent/map.json",
  )!;
  const expected = viewport(map.viewBox)
    .slice(2)
    .map(Math.ceil)
    .map((size) => size * 2);
  const images = await Promise.all(
    ["000000", "000032", "000073"].map((n) =>
      readFile(join(output, `frame-${n}.png`)),
    ),
  );
  for (const image of images) {
    expect(image.subarray(1, 4).toString()).toBe("PNG");
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual(expected);
    expect(await painted(page, image)).toBe(true);
  }
  expect(new Set(images.map((image) => image.toString("base64"))).size).toBe(3);
});

function frames(output: string, ...args: string[]) {
  return run(process.execPath, [
    "examples/clock/frames.mjs",
    output,
    "25",
    ...args,
  ]);
}

function painted(page: Page, image: Buffer) {
  return page.evaluate(async (image) => {
    const bitmap = await createImageBitmap(
      await (await fetch("data:image/png;base64," + image)).blob(),
    );
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const pixels = new Uint32Array(
      context.getImageData(0, 0, canvas.width, canvas.height).data.buffer,
    );
    const colors = new Map<number, number>();
    for (const pixel of pixels) colors.set(pixel, (colors.get(pixel) ?? 0) + 1);
    return (
      colors.size > 16 && pixels.length - Math.max(...colors.values()) > 500
    );
  }, image.toString("base64"));
}
