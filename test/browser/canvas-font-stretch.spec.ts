import { expect, test } from "@playwright/test";

// Chromium rejects a percentage font-stretch on a canvas context (#431).
test("measuring arrow labels logs no CanvasFontStretch warning", async ({
  page,
}) => {
  const messages: string[] = [];
  page.on("console", (message) => messages.push(message.text()));
  await page.goto("/integration/");
  const measured = await page.evaluate(async () => {
    const { mount, domMeasurer } = await import("/assets/integration.js");
    const map = JSON.parse(
      document.querySelector("#server script")!.textContent!,
    );
    const host = document.createElement("div");
    document.body.replaceChildren(host);
    const player = mount(host, map, { reducedMotion: true });
    await document.fonts.ready;
    const measurer = domMeasurer(player.root);
    let count = 0;
    for (const [edge, { label }] of Object.entries(
      map.edges as Record<string, { label?: { text: string } }>,
    ))
      if (label) {
        measurer.measure(label.text, { fontSize: 10.5, mono: true, edge });
        count++;
      }
    return count;
  });
  expect(measured).toBeGreaterThan(0);
  expect(messages.filter((m) => m.includes("CanvasFontStretch"))).toEqual([]);
});
