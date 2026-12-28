import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { programFromSource } from "../../../src/dsl/program.js";
import { state, visit } from "./draft-cases.js";
import { run } from "./replay-drawing.js";

const check = fc.constantFrom(
  state("Role", "toHaveText"),
  state("Role", "toHaveText", { value: 1 }),
  state("Role", "toHaveText", { value: 2 }),
  state("Save", "toBeEnabled"),
  state("Save", "toBeDisabled", { not: true }),
  state("Save", "toHaveCSS", { property: "color" }),
  state("Save", "toHaveAttribute", { property: "title" }),
  { ...state("Role", "toHaveText"), check: undefined },
);
const batch = fc.array(check, { minLength: 1, maxLength: 3 });

test("steps ending in the same box have equal known sets of checks", () => {
  fc.assert(
    fc.property(fc.array(batch, { minLength: 2, maxLength: 10 }), (groups) => {
      const file = run(
        groups.flatMap((group) => [visit("click", "Change"), ...group]),
      );
      const { steps } = programFromSource(makeDraft(file)).scenarios[0]!;
      // Derive each set directly from the events between clicks.
      const sets = new Map<string, { known: boolean; keys: Set<string> }>();
      let index = 0;
      for (const { args } of steps) {
        const box = args[1]!.text;
        const keys = new Set<string>();
        let known = true;
        expect(file.events[index++].action).toBe("click");
        while (file.events[index]?.action === "see") {
          const event = file.events[index++];
          if (event.action !== "see") throw new Error("expected a check");
          const { check, target } = event;
          if (!check?.is.startsWith("toBe") && !check?.value) known = false;
          keys.add(JSON.stringify([target, check]));
        }
        const earlier = sets.get(box);
        if (earlier) {
          expect(known).toBe(true);
          expect(earlier.known).toBe(true);
          expect(earlier.keys).toEqual(keys);
        }
        sets.set(box, { known, keys });
      }
      expect(index).toBe(file.events.length);
    }),
    { seed: 677, numRuns: 120 },
  );
});
