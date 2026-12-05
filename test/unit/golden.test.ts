import { expect, test } from "vitest";
import { createHash } from "node:crypto";
import golden from "../fixtures/render-golden.json" with { type: "json" };
import { resolvedMaps } from "./fixtures/maps";
import {
  derive,
  renderSvg,
  renderPanel,
  renderConcepts,
  renderDeeper,
} from "../../src/index";
import type { PlayerState } from "../../src/index";
test("all 1050 book renders preserve the oracle apart from documented presentation attributes", () => {
  // Natural sizing adds only a root width presentation attribute; drawing stays unchanged.
  // Namespace and layer-colour renames change only CSS references. Never regenerate the oracle.
  expect(golden).toHaveLength(1050);
  const maps = Object.fromEntries(
    resolvedMaps().map(({ id, map }) => [id, map]),
  );
  for (const { id, state, sha256 } of golden) {
    const map = maps[id],
      frame = derive(map, state as PlayerState);
    expect(
      createHash("sha256")
        .update(
          JSON.stringify([
            renderSvg(map, { frame })
              .replace(`<svg width="${(map.viewBox[0] * 16) / 10.5}" `, "<svg ")
              .replace("var(--cmap-muted-fg)", "var(--muted-fg)")
              .replace(
                /style="--cmap-local-color:var\(--cmap-layer-([A-Za-z][A-Za-z0-9_-]*),var\(--cmap-layer\)\)"/g,
                'style="--c:var(--$1)"',
              ),
            renderPanel(map, frame),
            renderConcepts(map).replace(
              /style="--cmap-local-color:var\(--cmap-layer-([A-Za-z][A-Za-z0-9_-]*),var\(--cmap-layer\)\)"/g,
              (_, layer) =>
                `style="--c:var(--pw-${layer === "app" ? "test" : layer})"`,
            ),
            renderDeeper(map),
          ]),
        )
        .digest("hex"),
      `${id} ${JSON.stringify(state)}`,
    ).toBe(sha256);
  }
});
