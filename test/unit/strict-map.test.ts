import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { expect, test } from "vitest";
import * as fc from "fast-check";
import * as z from "zod/mini";
import {
  ResolvedMapSchema,
  SourceMapSchema,
  mapSchema,
  sourceMapSchema,
  renderSvg,
} from "../../src/index.js";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { resolveInput } from "../../src/element/input.js";
import { sourceFixture } from "./layout/fixture.js";
import { resolvedFixture } from "./fixtures/map.js";

type Shape = {
  type?: string | string[];
  properties?: Record<string, Shape>;
  additionalProperties?: Shape | boolean;
  items?: Shape;
  prefixItems?: Shape[];
  anyOf?: Shape[];
  minItems?: number;
  minimum?: number;
  const?: unknown;
  enum?: unknown[];
  format?: string;
};
type Path = (string | number)[];

// Include optional fields, one id per record and every variant of a hint.
// Record the enclosing map path while building an otherwise valid input.
function specimen(root: Shape) {
  const paths = new Map<Shape, Path>();
  function fill(s: Shape, path: Path): unknown {
    if (Array.isArray(s.type)) return fill({ ...s, type: s.type[0] }, path);
    if (path[0] === "icons" && path.at(-1) === "path") return "M0 0";
    if (path[0] === "kinds" && path.at(-1) === "color") return "#123456";
    if (s.const !== undefined) return s.const;
    if (s.enum) return s.enum[0];
    if (s.anyOf) return fill(s.anyOf[0], path);
    if (s.properties) {
      expect(s.additionalProperties, path.join(".")).toBe(false);
      paths.set(s, path);
      return Object.fromEntries(
        Object.entries(s.properties).map(([k, v]) => [
          k,
          fill(v, [...path, k]),
        ]),
      );
    }
    if (typeof s.additionalProperties === "object")
      return { a: fill(s.additionalProperties, [...path, "a"]) };
    if (s.prefixItems)
      return s.prefixItems.map((part, i) => fill(part, [...path, i]));
    if (s.items) {
      const variants = s.items.anyOf ?? [s.items];
      return Array.from(
        { length: Math.max(s.minItems ?? 1, variants.length) },
        (_, i) => fill(variants[i % variants.length], [...path, i]),
      );
    }
    if (s.type === "string")
      return s.format === "uri" ? "https://example.org/" : "a";
    if (s.type === "boolean") return true;
    if (s.type === "number" || s.type === "integer")
      return Math.max(1, s.minimum ?? 1);
    throw new Error("Unhandled schema at " + path.join("."));
  }
  const map = fill(root, []);
  // A new union or nested shape cannot be silently left out by fill().
  function covered(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("properties" in value) expect(paths.has(value as Shape)).toBe(true);
    Object.values(value).forEach(covered);
  }
  covered(root);
  return { map, paths: [...paths.values()] };
}

for (const [name, schema] of [
  ["source", SourceMapSchema],
  ["resolved", ResolvedMapSchema],
] as const) {
  test(
    name +
      " rejects a fresh field at every fixed object, including all hint variants",
    () => {
      const json = JSON.parse(readFileSync(name + "-map.schema.json", "utf8"));
      const validate = addFormats(
        new Ajv2020({ allErrors: true, allowUnionTypes: true }),
      ).compile(json);
      const { map, paths } = specimen(json);
      expect(validate(map), JSON.stringify(validate.errors)).toBe(true);
      schema.parse(map);
      fc.assert(
        fc.property(fc.stringMatching(/^extra[A-Z]{1,8}$/), (key) => {
          for (const path of paths) {
            const input = structuredClone(map);
            const target = path.reduce(
              (parent, k) => Reflect.get(parent as object, k),
              input,
            );
            Object.assign(target as object, { [key]: true });
            const parsed = schema.safeParse(input);
            if (parsed.success)
              throw new Error("Accepted extra field at " + path.join("."));
            expect(parsed.error.issues).toContainEqual(
              expect.objectContaining({
                code: "unrecognized_keys",
                path,
                keys: [key],
              }),
            );
            expect(validate(input)).toBe(false);
            expect(validate.errors).toContainEqual(
              expect.objectContaining({
                keyword: "additionalProperties",
                instancePath: path.map((k) => "/" + k).join(""),
                params: { additionalProperty: key },
              }),
            );
          }
        }),
        { numRuns: 4 },
      );
    },
  );
}

test("editor metadata never selects a schema or becomes a layout premise", async () => {
  const hint = { $schema: "not a URL" };
  const source = sourceFixture(),
    resolved = resolvedFixture();
  for (const [schema, map] of [
    [SourceMapSchema, source],
    [ResolvedMapSchema, resolved],
  ] as const) {
    const parsed = schema.parse({ ...map, ...hint });
    expect(parsed.$schema).toBe(hint.$schema);
    expect(schema.safeParse({ ...map, $schema: 3 }).success).toBe(false);
    expect(await layout(parsed, dagreEngine)).toStrictEqual(
      await layout(map, dagreEngine),
    );
    expect(parsed.$schema).toBe(hint.$schema);
  }
  expect(renderSvg({ ...resolved, ...hint })).toBe(renderSvg(resolved));
  const host = await resolveInput({ ...source, ...hint }, (map) =>
    layout(map, dagreEngine),
  );
  expect(host.map).not.toHaveProperty("$schema");
});

test("host leaves keep their own unknown-key policy", () => {
  const leaves = {
    text: z.string(),
    source: z.looseObject({ url: z.string() }),
    deeper: z.object({ title: z.string() }),
  };
  for (const [schema, input] of [
    [sourceMapSchema(leaves), sourceFixture()],
    [mapSchema(leaves), resolvedFixture()],
  ] as const) {
    const step = input.scenarios[0].steps[0];
    Object.assign(step, {
      sources: [{ url: "local", page: 2 }],
      deeper: [{ title: "more", page: 3 }],
    });
    expect(schema.parse(input).scenarios[0].steps[0]).toMatchObject({
      sources: [{ url: "local", page: 2 }],
      deeper: [{ title: "more" }],
    });
    expect(schema.safeParse(Object.assign(input, { other: 1 })).success).toBe(
      false,
    );
  }
});
