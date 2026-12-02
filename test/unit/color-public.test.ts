import { expect, test } from "vitest";
import { palette, checkColors, ColorError } from "../../src/color/index.js";

test("palette keeps each theme's fixed colours and emits existing CSS properties", () => {
  const p = palette(["server"], {
    fixed: { light: { server: "#753646" }, dark: { server: "#DAA4B2" } },
    accent: { light: "#285bb5", dark: "#65a7fa" },
  });
  expect(p.light.layers.server).toBe("#753646");
  expect(p.dark.layers.server).toBe("#DAA4B2");
  expect(p.toCss({ light: ".map-ui", dark: "[data-theme=dark] .map-ui" })).toBe(
    `.map-ui {
  --cmap-bg: #ffffff;
  --cmap-node: #ffffff;
  --cmap-fg: #202124;
  --cmap-muted-fg: #666666;
  --cmap-border: #b4b8be;
  --cmap-accent: #285bb5;
  --cmap-layer-server: #753646;
}
[data-theme=dark] .map-ui {
  --cmap-bg: #17191d;
  --cmap-node: #1f2227;
  --cmap-fg: #e6e7ea;
  --cmap-muted-fg: #a4a8b0;
  --cmap-border: #626975;
  --cmap-accent: #65a7fa;
  --cmap-layer-server: #DAA4B2;
}`,
  );
});

test("public palette produces checked themes around a requested accent hue", () => {
  const p = palette(["client", "server"], { accentHue: 40 });
  for (const theme of [p.light, p.dark]) {
    expect(
      checkColors(theme).defects.filter((d) => d.severity === "hard"),
    ).toEqual([]);
  }
  expect(p.light.accent).not.toBe("#0061be");
});

test.each(["bad; color:red", "", "1layer", "a b"])(
  "rejects a layer id that cannot become a CSS property: %s",
  (id) => expect(() => palette([id])).toThrow(ColorError),
);

test("rejects duplicate ids instead of silently losing a generated layer", () => {
  expect(() => palette(["a", "a"])).toThrow(ColorError);
});
