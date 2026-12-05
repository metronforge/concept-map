import { test, expect } from "@playwright/test";

// A real DOM is needed to check hydration identity, root attributes and SVG refs.
for (const figureHost of [false, true])
  for (const hydrate of [false, true])
    test(`mount honors ids with figure host ${figureHost} and hydration ${hydrate}`, async ({
      page,
    }) => {
      await page.goto("/integration/");
      const result = await page.evaluate(
        async ({ figureHost, hydrate }) => {
          const map = JSON.parse(
            document.querySelector("#server script")!.textContent!,
          );
          const { mount, renderFigure } =
            await import("/assets/integration.js");
          const container = document.createElement("div");
          document.body.append(container);
          if (hydrate || figureHost)
            container.innerHTML = renderFigure(map, { id: "first" });
          const host = figureHost
            ? (container.firstElementChild as HTMLElement)
            : container;
          if (!hydrate) mount(host, map, { id: "first", reducedMotion: true });
          const svg = host.querySelector("svg");
          const same = mount(host, map, { id: "first", reducedMotion: true });
          const kept = svg === host.querySelector("svg");
          const changed = mount(host, map, {
            id: "second",
            reducedMotion: true,
          });
          const changedSvg = host.querySelector("svg");
          const id = changed.root.id;
          const rebuilt = changedSvg !== svg;
          const removed = mount(host, map, { reducedMotion: true });
          const removedId = removed.root.id;
          const removalRebuilt = host.querySelector("svg") !== changedSvg;
          const other = document.createElement("div");
          document.body.append(other);
          const sibling = mount(other, map, { reducedMotion: true });
          const markers = [removed, sibling].map((player) => {
            const marker = player.root.querySelector("marker")!.id;
            const refs = [...player.root.querySelectorAll("[marker-end]")].map(
              (edge) => edge.getAttribute("marker-end"),
            );
            return { marker, refs };
          });
          same.dispatch({ type: "next" });
          const destroyedStep = same.state.step;
          removed.destroy();
          sibling.destroy();
          return {
            kept,
            id,
            rebuilt,
            removedId,
            removalRebuilt,
            markers,
            destroyedStep,
          };
        },
        { figureHost, hydrate },
      );
      expect(result.kept).toBe(true);
      expect(result.id).toBe("second");
      expect(result.rebuilt).toBe(true);
      expect(result.removedId).toBe("");
      expect(result.removalRebuilt).toBe(true);
      expect(result.destroyedStep).toBe(0);
      expect(result.markers[0].marker).not.toBe(result.markers[1].marker);
      for (const { marker, refs } of result.markers) {
        expect(refs.length).toBeGreaterThan(0);
        expect(refs.every((ref) => ref === `url(#${marker})`)).toBe(true);
      }
    });
