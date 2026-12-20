import { expect, test } from "@playwright/test";
import example from "../../examples/frameworks/react/map.json" with { type: "json" };

// Real-font heading bounds: the estimate cannot see every touch (#441).
test("measured headings find a touch between lane and frame headings, and the framework example is clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  const result = await page.evaluate(async (example) => {
    const { mount, checkHeadings, createHeadingMeasurer } =
      await import("/assets/integration.js");
    const run = async (map: typeof example) => {
      const host = document.createElement("div");
      document.body.replaceChildren(host);
      const player = mount(host, map, { reducedMotion: true });
      const measure = await createHeadingMeasurer(player.root);
      return checkHeadings(map, map, measure);
    };
    // A narrow frame puts its right-aligned heading over the lane heading in
    // every engine; the example's former width (100) touched only in some.
    const touching = structuredClone(example);
    touching.frames.outer.box = [0, 0, 70, 180];
    return { touching: await run(touching), example: await run(example) };
  }, example);
  expect(result.example).toEqual([]);
  expect(result.touching).toContainEqual(
    expect.objectContaining({
      kind: "heading",
      heading: { kind: "lane", id: "client" },
      other: { kind: "frame", id: "outer" },
      measurement: "measured",
    }),
  );
});
