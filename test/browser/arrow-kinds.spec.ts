import { expect, test, type Locator } from "@playwright/test";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { renderFigure } from "../../src/render/figure.js";
import agent from "../../examples/agent/map.json" with { type: "json" };

async function paint(edge: Locator) {
  return edge.evaluate((group) => {
    const path = group.querySelector("path")!;
    const style = getComputedStyle(path);
    const id = path.getAttribute("marker-end")!.slice(5, -1);
    const head = document.getElementById(id)!.querySelector("path")!;
    return {
      stroke: style.stroke,
      width: parseFloat(style.strokeWidth),
      fill: getComputedStyle(head).fill,
      pattern: style.strokeDasharray,
      cap: style.strokeLinecap,
    };
  });
}

test("arrow meanings survive hydration, playback and host colours", async ({
  page,
}) => {
  const map = await layout(agent, dagreEngine);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  const markerSets = await page.evaluate(
    async ({ html, map }) => {
      const { mount } = await import("/assets/integration.js");
      document.body.innerHTML = `<div id="server">${html}</div><div id="fresh"></div>`;
      const server = document.querySelector<HTMLElement>("#server")!;
      const fresh = document.querySelector<HTMLElement>("#fresh")!;
      mount(server, map, { id: "demo" });
      mount(fresh, map);
      return [server, fresh].map((host) =>
        [...host.querySelectorAll("marker")].map((marker) => marker.id),
      );
    },
    { html: renderFigure(map, { id: "demo" }), map },
  );
  expect(markerSets[0]).toHaveLength(4);
  expect(markerSets[1]).toHaveLength(4);
  expect(new Set(markerSets.flat()).size).toBe(8);
  const figure = page.locator("#server");
  const edge = (id: string) => figure.locator(`g.edge[data-edge="${id}"]`);
  expect(await paint(edge("allowed"))).toEqual(
    await paint(page.locator('#fresh g.edge[data-edge="allowed"]')),
  );
  await expect(edge("allowed")).toHaveAttribute("aria-label", "Approved");
  await expect(
    figure.getByRole("list", { name: "Arrows" }).getByRole("listitem"),
  ).toHaveText(["Approved", "Rejected", "Feedback"]);
  await expect(figure.getByRole("img", { name: "Approved" })).toHaveCount(2);
  expect(await paint(edge("read"))).toMatchObject({
    stroke: "rgb(40, 91, 181)",
  });
  await figure.locator('[data-seg="3"]').click();
  await expect(edge("allowed")).toHaveClass(/\bcur\b/);
  const current = await paint(edge("allowed"));
  expect(current).toMatchObject({
    stroke: "rgb(46, 125, 79)",
    fill: "rgb(46, 125, 79)",
    pattern: "none",
  });
  await figure.locator('[data-seg="4"]').click();
  const revealed = await paint(edge("allowed"));
  expect(current.width).toBeGreaterThan(revealed.width);
  expect(revealed.stroke).toBe(current.stroke);

  await figure.locator(".map-ui").evaluate((root: HTMLElement) => {
    root.style.setProperty("--cmap-edge-kind-approved", "#125678");
  });
  await figure.locator('[data-mode="all"]').click();
  await expect(edge("allowed")).toHaveClass(/\btrail\b/);
  expect(await paint(edge("allowed"))).toMatchObject({
    stroke: "rgb(18, 86, 120)",
    fill: "rgb(18, 86, 120)",
  });
});

test("arrow patterns stay distinct in forced colours", async ({ page }) => {
  const map = await layout(agent, dagreEngine);
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.evaluate(
    (html) => (document.body.innerHTML = html),
    renderFigure(map),
  );
  const paints = await Promise.all(
    ["allowed", "blocked", "retry"].map((id) =>
      paint(page.locator(`g.edge[data-edge="${id}"]`)),
    ),
  );
  expect(new Set(paints.map((arrow) => arrow.pattern)).size).toBe(3);
  expect(paints[2].cap).toBe("round");
  for (const arrow of paints) {
    expect(arrow.stroke).not.toBe("none");
    expect(arrow.fill).toBe(arrow.stroke);
  }
});
