import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { check, checkHeadings } from "../../src/layout/index";
import { ResolvedMapSchema } from "../../src/schema";

test("framework maps match and pass heading and layout checks", () => {
  const [react, svelte, vue] = ["react", "svelte", "vue"].map((framework) =>
    readFileSync(`examples/frameworks/${framework}/map.json`, "utf8"),
  );
  expect(svelte).toBe(react);
  expect(vue).toBe(react);

  const map = ResolvedMapSchema.parse(JSON.parse(react));
  expect(checkHeadings(map, map)).toEqual([]);
  expect(check(map, map).hard).toBe(0);
});
