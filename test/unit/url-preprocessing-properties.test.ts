import { expect, test } from "vitest";
import fc from "fast-check";
import { isSafeUrl } from "../../src/render/url";

const outerControls = fc
  .array(fc.integer({ min: 0, max: 32 }), { maxLength: 8 })
  .map((codes) => String.fromCharCode(...codes));

const splitScheme = fc
  .constantFrom("javascript", "data", "vbscript", "file", "x-custom")
  .chain((scheme) =>
    fc.record({
      scheme: fc.constant(scheme),
      split: fc.integer({ min: 1, max: scheme.length - 1 }),
      prefix: outerControls,
      suffix: outerControls,
      repeats: fc.integer({ min: 1, max: 4 }),
    }),
  );

test("URL preprocessing preserves internal controls except tabs and newlines", () => {
  fc.assert(
    fc.property(splitScheme, ({ scheme, split, prefix, suffix, repeats }) => {
      const wrap = (text: string) => `${prefix}${text}:payload${suffix}`;
      const left = scheme.slice(0, split);
      const right = scheme.slice(split);

      // A = no scheme, B = allowed scheme. (0, 0) -> false.
      expect(isSafeUrl(wrap(scheme))).toBe(false);
      // (0, 1) -> true pairs with (0, 0) for B's independence.
      expect(isSafeUrl(wrap("https"))).toBe(true);

      // Each C0/space is internal, not outer padding. Only TAB/LF/CR
      // disappear; every other code breaks the scheme into a relative URL.
      for (let code = 0; code <= 32; code++) {
        const separator = String.fromCharCode(code).repeat(repeats);
        const url = wrap(`${left}${separator}${right}`);
        if (code === 9 || code === 10 || code === 13) {
          expect(isSafeUrl(url), JSON.stringify(url)).toBe(false);
        } else {
          // (1, skipped) -> true pairs with (0, 0) for A's masking pair.
          expect(isSafeUrl(url), JSON.stringify(url)).toBe(true);
        }
      }
    }),
  );
});
