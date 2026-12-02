import { expect, test } from "vitest";
import { generateTheme } from "../../src/color/generate.js";
import { checkColors } from "../../src/color/check.js";
import { ColorError } from "../../src/color/errors.js";

// Ignoring a host accent would make a proposed fallback fail against its real CSS.
test.each(["light", "dark"] as const)(
  "%s fallback keeps the host accent and passes all hard checks",
  (mode) => {
    const accent = mode === "light" ? "#285bb5" : "#65a7fa";
    const theme = generateTheme(["fallback"], mode, { accent });
    expect(theme.accent).toBe(accent);
    expect(
      checkColors(theme).defects.filter((d) => d.severity === "hard"),
    ).toEqual([]);
    expect(checkColors(theme).metrics.pairs[0].distance).toBeGreaterThanOrEqual(
      0.06,
    );
  },
);

test("fixed accent keeps short uppercase hex spelling", () => {
  expect(generateTheme(["a"], "light", { accent: "#36C" }).accent).toBe("#36C");
});

test("invalid fixed accent names its path in ColorError", () => {
  try {
    generateTheme(["a"], "light", { accent: "red" });
    expect.fail("invalid accent must throw");
  } catch (error) {
    expect(error).toBeInstanceOf(ColorError);
    expect((error as ColorError).path).toBe("accent");
  }
});

test("a fixed accent conflict remains visible to the checker", () => {
  const theme = generateTheme(["a"], "light", {
    accent: "#285bb5",
    fixed: { a: "#285bb5" },
  });
  expect(checkColors(theme).defects).toContainEqual(
    expect.objectContaining({
      kind: "indistinct",
      severity: "hard",
      values: expect.objectContaining({ distance: 0 }),
    }),
  );
});
