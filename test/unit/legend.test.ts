import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema, ResolvedMapSchema } from "../../src/schema.js";
import { renderFigure } from "../../src/render/figure.js";
import { resolvedFixture } from "./fixtures/map.js";
import { sourceFixture } from "./layout/fixture.js";

test.each([
  [SourceMapSchema, sourceFixture],
  [ResolvedMapSchema, resolvedFixture],
] as const)("only true is valid for legend", (schema, fixture) => {
  for (const legend of [false, 1, "true", null]) {
    expect(
      schema.safeParse({ ...fixture(), legend }).error?.issues,
    ).toContainEqual(
      expect.objectContaining({
        path: ["legend"],
        message: expect.stringContaining("true"),
      }),
    );
  }
  expect(schema.parse({ ...fixture(), legend: true }).legend).toBe(true);
});

function example() {
  const map = resolvedFixture();
  map.legend = true;
  map.edgeKinds = {
    solid: { label: 'A < "B" & C', line: "solid" },
    unused: { label: "Missing" },
    dots: { label: "Feedback", line: "dotted", color: "#123456" },
    broken: { label: "Rejected", line: "dashed" },
  };
  return map;
}

test("the list follows used kinds in declaration order and escapes both labels and the list name", () => {
  const map = example();
  for (const kind of ["broken", "dots", "solid", "broken"])
    map.edges["e" + Object.keys(map.edges).length] = { ...map.edges.ab, kind };
  const html = renderFigure(map, { strings: { arrows: 'Links & "lines"' } });
  const list =
    html.match(/<\/svg><\/div>(<ul class="legend".*?<\/ul>)<\/section>/)?.[1] ??
    "";
  expect(list).toContain('aria-label="Links &amp; &quot;lines&quot;"');
  expect(
    [...list.matchAll(/<li data-kind="([^"]+)"/g)].map((m) => m[1]),
  ).toEqual(["solid", "dots", "broken"]);
  expect(list).toContain("A &lt; &quot;B&quot; &amp; C");
  expect(list.match(/aria-hidden="true"/g)).toHaveLength(3);
  expect(list).not.toMatch(/<marker| id=| style=/);
});

test("a legend needs at least one kind in use", () => {
  const map = example();
  expect(renderFigure(map)).not.toContain('<ul class="legend"');
  map.edges.ab.kind = "dots";
  expect(renderFigure(map)).toContain(
    '<ul class="legend" aria-label="Arrows">',
  );
  delete map.legend;
  expect(renderFigure(map)).not.toContain('<ul class="legend"');
});

test.each([
  ["solid", "solid", "var(--cmap-muted-fg)"],
  ["dots", "dotted", "var(--cmap-edge-kind-dots,#123456)"],
  ["broken", "dashed", "var(--cmap-muted-fg)"],
])("sample for %s uses its pattern and colour", (kind, line, color) => {
  const map = example();
  map.edges.ab.kind = kind;
  const sample =
    renderFigure(map).match(/<li data-kind="[^"]+">(.*?)<\/svg>/)?.[1] ?? "";
  expect(sample).toContain(`data-line="${line}"`);
  expect(sample).toContain(`stroke="${color}"`);
  expect(sample).toContain(`fill="${color}"`);
});

test("legend labels are exactly the used kinds in table order", () => {
  fc.assert(
    fc.property(
      fc.array(fc.stringMatching(/^[a-zA-Z ]{1,16}$/), {
        minLength: 1,
        maxLength: 12,
      }),
      fc.array(fc.nat(30)),
      (labels, choices) => {
        const map = resolvedFixture();
        map.legend = true;
        map.edgeKinds = Object.fromEntries(
          labels.map((label, i) => ["k" + i, { label }]),
        );
        for (const [i, n] of choices.entries())
          map.edges["e" + i] = {
            ...map.edges.ab,
            kind: "k" + (n % labels.length),
          };
        const expected = Object.entries(map.edgeKinds)
          .filter(([id]) => Object.values(map.edges).some((e) => e.kind === id))
          .map(([, row]) => row.label);
        const actual = [
          ...renderFigure(map).matchAll(
            /<li data-kind="[^"]+">.*?<\/svg>(.*?)<\/li>/g,
          ),
        ].map((m) => m[1]);
        expect(actual).toEqual(expected);
      },
    ),
  );
});

test.each([
  ["a kind takes the line of its dashed arrows", [true, true], "dashed"],
  ["arrows that differ get a solid sample", [true, false], "solid"],
] as const)("%s", (_, dashed, line) => {
  const map = example();
  map.edgeKinds = { retry: { label: "Retry" } };
  map.edges = Object.fromEntries(
    dashed.map((d, i) => [
      `e${i}`,
      { ...map.edges.ab, kind: "retry", dashed: d },
    ]),
  );
  expect(renderFigure(map)).toContain(`data-line="${line}"`);
});
