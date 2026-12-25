import { occupiedExtents } from "../../src/layout/occupied-extent.js";
import { expect, test } from "vitest";
import {
  SourceMapSchema,
  ResolvedMapSchema,
  renderSvg,
} from "../../src/index.js";
import {
  layout,
  layoutNarrow,
  checkNodeText,
  validateReferences,
} from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { palette, checkColors } from "../../src/color/index.js";
import { icons } from "../../src/schema/icons.js";
import { parsePath } from "../../src/schema/path-syntax.js";
import { sameContent } from "../../src/schema/same-content.js";
import { resolvedFixture } from "./fixtures/map.js";
import { sourceFixture } from "./layout/fixture.js";
import coffee from "../../examples/coffee/kinds.json" with { type: "json" };

for (const [schema, fixture] of [
  [SourceMapSchema, sourceFixture],
  [ResolvedMapSchema, resolvedFixture],
] as const) {
  const mode = schema === SourceMapSchema ? "source" : "resolved";
  test(
    mode + " names the offending node or kind, including inherited names",
    () => {
      const map = fixture();
      map.nodes.a.kind = "constructor";
      expect(schema.safeParse(map).error?.issues[0].path).toEqual([
        "nodes",
        "a",
        "kind",
      ]);
      expect(() => validateReferences(map)).toThrow("nodes.a.kind");
      map.kinds = { constructor: { label: "Role", icon: "toString" } };
      expect(schema.safeParse(map).error?.issues[0].path).toEqual([
        "kinds",
        "constructor",
        "icon",
      ]);
      expect(() => validateReferences(map)).toThrow("kinds.constructor.icon");
    },
  );
  test(mode + " rejects malformed colours and unsafe paths", () => {
    const map = fixture();
    for (const color of ["red", "#fff", "#1234567", "#12345g", "url(x)"])
      expect(
        schema.safeParse({ ...map, kinds: { a: { label: "A", color } } })
          .success,
      ).toBe(false);
    for (const path of [
      "",
      "L1 2",
      "M0",
      "M1 2Z0",
      "M1 2L0,",
      "M1e999 0",
      "M0 0A1 2 0 2 0 3 3",
      "M1 2<script/>",
      "M0 0 url(x)",
      "M0 0 javascript:alert(1)",
      'M0 0" onload="run()',
    ]) {
      expect(
        schema.safeParse({ ...map, icons: { a: { path } } }).error?.issues[0]
          .path,
        path,
      ).toEqual(["icons", "a", "path"]);
    }
  });
  test(mode + " enforces inclusive table and path limits", () => {
    const map = fixture();
    const row = { path: "m0 0".padEnd(2000) };
    map.icons = Object.fromEntries(
      Array.from({ length: 100 }, (_, i) => ["i" + i, row]),
    );
    map.kinds = Object.fromEntries(
      Array.from({ length: 100 }, (_, i) => [
        "k" + i,
        { label: "A", icon: "i" + i },
      ]),
    );
    schema.parse(map);
    expect(
      schema.safeParse({ ...map, icons: { ...map.icons, extra: row } }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        ...map,
        kinds: { ...map.kinds, extra: { label: "A" } },
      }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        ...map,
        icons: { ...map.icons, i0: { path: row.path + " " } },
      }).success,
    ).toBe(false);
  });
}
test("each built-in draws a path and a local icon wins", () => {
  const map = resolvedFixture();
  map.nodes.a.kind = "db";
  expect(Object.keys(icons)).toEqual(
    "database cloud service server script queue user browser file message clock lock".split(
      " ",
    ),
  );
  for (const [icon, path] of Object.entries(icons)) {
    parsePath(path);
    map.kinds = { db: { label: 'A <"store">', icon } };
    const svg = renderSvg(ResolvedMapSchema.parse(map));
    expect(svg).toContain(`d="${path}"`);
    expect(svg).toContain('aria-label="A &lt;&quot;store&quot;&gt;"');
    expect(svg).toContain("var(--cmap-kind-db,var(--cmap-local-color))");
  }
  map.icons = { lock: { path: "M1 1H2" } };
  expect(renderSvg(map)).toContain('d="M1 1H2"');
  expect(renderSvg(map)).not.toContain(icons.lock);
});
test("only an icon takes space and hand drawings keep their boxes", async () => {
  const map = resolvedFixture();
  map.nodes.a.label = "AAA";
  const before = renderSvg(map);
  expect(checkNodeText(map, map).some((v) => v.node === "a")).toBe(false);
  map.nodes.a.kind = "db";
  map.kinds = { db: { label: "Storage" } };
  expect(renderSvg(map)).toBe(
    before.replace('data-node="a"', 'data-node="a" data-kind="db"'),
  );
  map.kinds.db.icon = "database";
  const drawn = await layout(map, dagreEngine);
  expect(drawn.nodes.a.box).toEqual([10, 10, 50, 30]);
  const tiny = structuredClone(drawn);
  tiny.nodes.a.box = [10, 10, 15, 16];
  expect(occupiedExtents(tiny, 10.5).a.parts).toContainEqual({
    id: "icon:a",
    box: [20, 8, 20, 20],
  });
  expect(
    checkNodeText(map, drawn).some(
      (v) => v.node === "a" && v.overflow.right > 0,
    ),
  ).toBe(true);
});
test("automatic and narrow layouts reserve the slot and preserve content", async () => {
  const map = SourceMapSchema.parse(coffee);
  const plain = structuredClone(map);
  for (const node of Object.values(plain.nodes)) delete node.kind;
  const a = await layout(plain, dagreEngine);
  const b = await layout(map, dagreEngine);
  for (const [id, node] of Object.entries(b.nodes))
    expect(node.box[2]).toBe(a.nodes[id].box[2] + 26);
  const narrow = await layoutNarrow(map, dagreEngine, 11);
  expect(narrow!.viewBox[0]).toBeGreaterThan(b.viewBox[0]);
  for (const drawing of [b, narrow!]) {
    expect(drawing.kinds).toEqual(coffee.kinds);
    expect(drawing.icons).toEqual(coffee.icons);
    expect(checkNodeText(map, drawing)).toEqual([]);
    sameContent(drawing, map);
  }
  const changed = structuredClone(b);
  changed.nodes.guest.kind = "drink";
  changed.icons!.cup.path = "M0 1";
  changed.kinds!.drink.color = "#123456";
  for (const path of [
    "nodes.guest.kind",
    "icons.cup.path",
    "kinds.drink.color",
  ])
    expect(() => sameContent(changed, map)).toThrow(path);
});
test("kind contrast uses the node and requires 3:1 in both themes", () => {
  const p = palette(["layer"], { kinds: { db: "#777777" } });
  expect(p.toCss({ light: "a", dark: "b" })).toContain(
    "--cmap-kind-db: #777777;",
  );
  for (const theme of [p.light, p.dark]) {
    const metrics = checkColors(theme).metrics.contrasts.filter(
      (c) => c.path === "kinds.db",
    );
    expect(metrics).toHaveLength(1);
    expect(metrics[0]).toMatchObject({ minimum: 3, background: "base.node" });
    expect(metrics[0].ratio).toBeGreaterThanOrEqual(3);
    expect(
      checkColors({ ...theme, kinds: { db: theme.base.node } }).defects,
    ).toContainEqual(
      expect.objectContaining({ path: "kinds.db", severity: "hard" }),
    );
    expect(() =>
      palette(["layer"], { kinds: { db: theme.base.node } }),
    ).toThrow();
  }
});
