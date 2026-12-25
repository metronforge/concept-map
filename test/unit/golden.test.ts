import { expect, test } from "vitest";
import { createHash } from "node:crypto";
import golden from "../fixtures/render-golden.json" with { type: "json" };
import fixes from "../fixtures/transition-fixes.json" with { type: "json" };
import { resolvedMaps } from "./fixtures/maps";
import { renderPanel } from "../../src/render/panel.js";
import {
  derive,
  renderSvg,
  renderConcepts,
  renderDeeper,
} from "../../src/index";
import type { PlayerState } from "../../src/index";
import type { ResolvedMap } from "../../src/schema";

// Callouts that share a node now form a row (#195); the oracle has them all in
// the corner. Move the k-th marker back by its 20-unit row offset.
function cornerCallouts(svg: string, map: ResolvedMap) {
  const seen = new Map<string, number>();
  for (const [number, [node]] of Object.entries(map.callouts)) {
    const k = seen.get(node!) ?? 0;
    seen.set(node!, k + 1);
    if (k === 0) continue;
    const at = (x: string) => String(Number(x) - 20 * k);
    svg = svg.replace(
      new RegExp(
        `(data-callout="${number}"><circle cx=")([^"]+)("[^>]*></circle><text x=")([^"]+)"`,
      ),
      (_, a, cx, b, tx) => `${a}${at(cx)}${b}${at(tx)}"`,
    );
  }
  return svg;
}
test("all 298 book renders preserve the oracle apart from documented presentation attributes", () => {
  // Natural sizing adds only a root width presentation attribute; drawing stays unchanged.
  // Namespace and layer-colour renames change only CSS references, and callout
  // rows only move markers that shared a corner. Never regenerate the oracle.
  expect(golden).toHaveLength(298);
  const maps = Object.fromEntries(
    resolvedMaps().map(({ id, map }) => [id, map]),
  );
  // The oracle predates the entries that scenario transitions need (#426).
  for (const { id, scenario, step, node, field = "show" } of fixes) {
    const s = maps[id].scenarios.find((x) => x.id === scenario)!.steps[step];
    s[field as "show" | "current"] = s[field as "show" | "current"].filter(
      (n) => n !== node,
    );
  }
  for (const { id, state, sha256 } of golden) {
    const map = maps[id],
      frame = derive(map, state as PlayerState);
    expect(
      createHash("sha256")
        .update(
          JSON.stringify([
            cornerCallouts(renderSvg(map, { frame, lineJumps: false }), map)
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
