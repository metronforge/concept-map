import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { events } from "./replay-generators.js";
import { folder } from "./folder-files.js";
import { run } from "./replay-drawing.js";
import { visit } from "./draft-cases.js";

const valid = events.map((list) =>
  list.map((event) =>
    event.action === "open"
      ? visit("open", "/" + encodeURIComponent(event.target.path))
      : event,
  ),
);
const entry = fc.oneof(valid, fc.constant([]), fc.constant(null));

test("folder drafts match individual drafts and account for every input", () => {
  fc.assert(
    fc.property(fc.array(entry, { minLength: 1, maxLength: 9 }), (list) => {
      const f = folder();
      try {
        const rules = { hide: ["click Setup"] };
        const inputs = list.map(
          (items) => items && run([visit("click", "Setup"), ...items]),
        );
        inputs.forEach((item, i) => f.put(String(i), item));
        const bad = inputs.filter((item) => !item).length;
        const empty = inputs.filter((item) => item?.events.length === 1).length;
        const drawn = inputs.length - empty - bad;
        const result = f.draw(...(bad === list.length ? [] : f.rules(rules)));
        expect(result.code).toBe(bad ? 1 : 0);
        inputs.forEach((item, i) => {
          expect(f.read(String(i))).toBe(
            item && item.events.length > 1 ? makeDraft(item, rules) : undefined,
          );
        });
        const summary = [
          `Drew ${drawn} of ${list.length} ${list.length === 1 ? "run" : "runs"}.`,
          empty && `${empty} ${empty === 1 ? "has" : "have"} nothing to draw.`,
          bad && `${bad} could not be read.`,
        ]
          .filter(Boolean)
          .join(" ");
        expect(result.out.split("\n").at(-1)).toBe(summary);
      } finally {
        f.clean();
      }
    }),
    { seed: 684, numRuns: 50 },
  );
});
