import { expect, test } from "vitest";
import fc from "fast-check";
import { check, describeDefects } from "../../../src/layout/stages/report";
import type { Contact } from "../../../src/layout/stages/quality";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Removing the band filter must not turn advisory contacts into hard messages.
// Exercise every category independently, including an empty list and mixed bands.
test("descriptions include only hard contacts in each report category", () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 512 }), (ticks) => {
      const magnitude = ticks / 64;
      for (let group = 0; group < 7; group++) {
        const map = ResolvedMapSchema.parse(fixture);
        const report = check(map, map);
        report.constraints = [];
        report.overlaps = [];
        report.routes = [];
        report.labels = { labels: [], lines: [], boxes: [] };
        report.steps = { labels: [], boxes: [], steps: [] };
        report.lines = { boxes: [], shared: [] };
        const lists = [
          report.labels.labels,
          report.labels.lines,
          report.labels.boxes,
          report.steps.labels,
          report.steps.boxes,
          report.steps.steps,
          report.lines.boxes,
        ];
        const contact: Contact = {
          a: "first",
          b: "second",
          gap: -magnitude,
          band: "defect",
        };
        const prefixes = [
          "arrow labels overlap",
          "a line crosses an arrow label",
          "an arrow label covers a box",
          "a step number covers an arrow label",
          "a step number covers a box",
          "step numbers overlap",
          "a line passes over a box",
        ];
        expect(describeDefects(report)).toEqual([]);
        lists[group].push(contact);
        const expected = [
          `${prefixes[group]}: first and second (${magnitude} em)`,
        ];
        expect(describeDefects(report)).toEqual(expected);
        lists[group].push({ ...contact, a: "advisory", band: "tight" });
        expect(describeDefects(report)).toEqual(expected);
        lists[group].shift();
        expect(describeDefects(report)).toEqual([]);
      }
    }),
  );
});

// A second move splits an otherwise attached arrow into two nonempty pieces.
// Confusing disconnected with empty must fail even when the edge id varies.
test("disconnected generated paths are described as pieces rather than empty", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 50, max: 65 }),
      fc.integer({ min: 75, max: 90 }),
      fc.integer({ min: 0, max: 1000 }),
      (end, start, suffix) => {
        const map = ResolvedMapSchema.parse(fixture);
        map.scenarios[0].repeatBadges = [];
        const edge = `broken${suffix}`;
        map.edges[edge] = {
          from: "a",
          to: "b",
          path: `M35 40 V${end} M35 ${start} V100`,
        };
        const report = check(map, map);
        expect(report.routes).toEqual([{ edge, kind: "disconnected" }]);
        expect(describeDefects(report)).toEqual([
          `arrow ${edge} is drawn in pieces`,
        ]);
      },
    ),
  );
});
