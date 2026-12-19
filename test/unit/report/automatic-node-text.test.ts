import fc from "fast-check";
import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { derive } from "../../../src/model/frame";
import { renderSvg } from "../../../src/render/svg";
import { SourceMapSchema } from "../../../src/schema";
import type { LabelMeasurer } from "../../../src/layout/types";

const text = fc
  .array(fc.constantFrom("W", "i", "界"), { maxLength: 30 })
  .map((chars) => chars.join(""));

// Missing partition in the task's occupied-text decision: automatic nodes must
// contain every scenario variant, rather than merely report hand-box overflow.
// Read anchors from SSR, not estimateNodeText/checkNodeText or layout metrics.
// These independent reference advances describe only this test's glyph subset;
// custom-font cases use a known one-em advance multiplied by the supplied scale.
// Missing partition: supplied ink bearings must fit too, not only advance widths;
// dropping offsets in graph sizing makes the custom-font property fail.
for (const custom of [false, true]) {
  test(`automatic nodes contain every rendered text variant (custom font=${custom})`, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.record({ label: text, tag: text, mono: fc.boolean() }), {
          minLength: 1,
          maxLength: 4,
        }),
        text,
        fc.integer({ min: 1, max: 4 }),
        fc.integer({ min: 1, max: 4 }),
        fc.boolean(),
        fc.integer({ min: -10, max: 40 }),
        async (data, override, fontScale, visits, badges, left) => {
          const ids = data.map((_, i) => `n${i}`);
          const source = SourceMapSchema.parse({
            format: 3,
            id: "auto-text",
            title: "Automatic text containment",
            layers: { service: { label: "Service" } },
            nodes: Object.fromEntries(
              data.map((node, i) => [ids[i], { ...node, layer: "service" }]),
            ),
            edges: {},
            scenarios: [undefined, override, ""].map((label, i) => ({
              id: `s${i}`,
              label: `Scenario ${i}`,
              ...(label === undefined
                ? {}
                : {
                    nodeLabels: Object.fromEntries(
                      ids.map((id) => [id, label]),
                    ),
                  }),
              display: { nodeBadges: badges },
              steps: Array.from({ length: visits }, (_, j) => ({
                id: `step${j}`,
                title: "Visit",
                text: "",
                show: ids,
                // The first node owns the visit badge. Keep the previous visit
                // current too so the edgeless steps stay connected.
                current: [
                  ids[j % ids.length],
                  ...(j && ids.length > 1 ? [ids[(j - 1) % ids.length]] : []),
                ],
              })),
            })),
          });
          const measure: LabelMeasurer = (value, style) => ({
            width:
              [...value].length *
              (style.fontSize * fontScale + (style.letterSpacing ?? 0)),
            height: style.fontSize * 1.2,
            left,
          });
          const resolved = await layout(
            source,
            dagreEngine,
            custom ? { measureLabel: measure } : {},
          );
          for (
            let scenario = 0;
            scenario < source.scenarios.length;
            scenario++
          ) {
            for (const mode of ["step", "all"] as const) {
              for (let step = 0; step < visits; step++) {
                const frame = derive(resolved, { scenario, step, mode });
                const svg = renderSvg(resolved, { frame });
                for (const [index, id] of ids.entries()) {
                  const node = svg.match(
                    new RegExp(`data-node="${id}"[^>]*>(.*?)</g>`),
                  )![1];
                  const [x, y, w, h] = resolved.nodes[id].box;
                  const runs = [
                    ...node.matchAll(
                      /<text x="([^"]+)" y="([^"]+)" class="([^"]*)">([^<]*)<\/text>/g,
                    ),
                  ];
                  expect(runs).toHaveLength(data[index].tag ? 2 : 1);
                  expect(runs[0][4]).toBe(
                    scenario === 0
                      ? data[index].label
                      : scenario === 1
                        ? override
                        : "",
                  );
                  for (const [, tx, ty, className, value] of runs) {
                    const tag = className === "tag";
                    const em = tag ? 10.5 : 12.5;
                    const mono = tag || className === "mono";
                    const advances = { W: 0.988766, i: 0.277828, 界: 1 };
                    const width = [...value].reduce(
                      (sum, ch) =>
                        sum +
                        em *
                          ((custom
                            ? fontScale
                            : mono
                              ? 0.602
                              : advances[ch as keyof typeof advances]) +
                            (tag ? 0.05 : 0)),
                      0,
                    );
                    const inkLeft = Number(tx) + (custom ? left : 0);
                    expect(inkLeft).toBeGreaterThanOrEqual(x);
                    expect(inkLeft + width).toBeLessThanOrEqual(x + w);
                    expect(Number(ty) - em).toBeGreaterThanOrEqual(y);
                    expect(Number(ty) + 0.2 * em).toBeLessThanOrEqual(y + h);
                  }
                }
              }
            }
          }
        },
      ),
      { seed: 193, numRuns: 30 },
    );
  });
}
