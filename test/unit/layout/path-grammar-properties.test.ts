import { expect, test } from "vitest";
import fc from "fast-check";
import { parsePath } from "../../../src/schema/path-syntax";
import { referencePath } from "./path-reference";
import { polylines } from "../../../src/layout/stages/paths";
import { pathEnds } from "../../../src/model/path";

const whitespace = fc.constantFrom(" ", "\t", "\r", "\n", " \t\r\n");
const separator = fc.oneof(
  whitespace,
  fc
    .tuple(fc.constantFrom("", " ", "\t"), whitespace)
    .map(([before, after]) => `${before},${after}`),
);
const number = fc
  .tuple(
    fc.integer({ min: 10, max: 999 }),
    fc.constantFrom("", "+", "-"),
    fc.integer({ min: 1, max: 3 }),
  )
  .chain(([n, sign, exponent]) =>
    fc.constantFrom(
      `${sign}${n}`,
      `${sign}${n}.`,
      `${sign}.${n}`,
      `${sign}${n}.${n}`,
      `${sign}${n}e-${exponent}`,
      `${sign}${n}E+${exponent}`,
    ),
  );
// The generated semantic record is a second oracle alongside the reader.
const commands = [
  ["M", 2],
  ["L", 2],
  ["H", 1],
  ["V", 1],
  ["C", 6],
  ["S", 4],
  ["Q", 4],
  ["T", 2],
  ["A", 7],
] as const;
const path = fc
  .record({
    lower: fc.boolean(),
    join: separator,
    pad: whitespace,
    repeats: fc.integer({ min: 2, max: 4 }),
    numbers: fc.array(number, { minLength: 7, maxLength: 7 }),
    flags: fc.tuple(fc.boolean(), fc.boolean()),
  })
  .map(({ lower, join, pad, repeats, numbers, flags }) => {
    const pieces: string[] = [];
    const expected: { command: string; values: number[] }[] = [];
    for (const [upper, arity] of commands) {
      const command = lower ? upper.toLowerCase() : upper;
      const args = numbers.slice(0, arity);
      if (upper === "A") {
        args[0] = args[0].replace(/^[-+]/, "");
        args[1] = args[1].replace(/^[-+]/, "");
        args[3] = flags[0] ? "1" : "0";
        args[4] = flags[1] ? "1" : "0";
      }
      pieces.push(
        `${command}${pad}${Array(repeats).fill(args.join(join)).join(join)}`,
      );
      for (let group = 0; group < repeats; group++) {
        expected.push({
          command: upper === "M" && group > 0 ? (lower ? "l" : "L") : command,
          values: args.map(Number),
        });
      }
    }
    const close = lower ? "z" : "Z";
    expected.push({ command: close, values: [] });
    return { text: `${pad}${pieces.join(pad)}${close}${pad}`, expected };
  });

test("generated command groups retain numbers, case and implicit command meaning", () => {
  fc.assert(
    fc.property(path, ({ text, expected }) => {
      expect(referencePath(text)).toEqual(expected);
      expect(parsePath(text)).toEqual(referencePath(text));
    }),
    { numRuns: 100 },
  );
});

test("one-character path corruptions are rejected by both readers", () => {
  fc.assert(
    fc.property(path, fc.nat(), ({ text }, offset) => {
      const at = offset % text.length;
      const corruptions = [
        `${text.slice(0, at)}@${text.slice(at + 1)}`,
        text.replace(/[Mm]/, (command) => `${command},`),
        `${text},`,
        text.replace(/[Mm]/, (command) => (command === "M" ? "L" : "l")),
        `${text}0`,
      ];
      for (const corrupted of corruptions) {
        expect(() => referencePath(corrupted)).toThrow();
        expect(() => parsePath(corrupted)).toThrow(/Invalid SVG path/);
      }
    }),
    { numRuns: 100 },
  );
});

/** Ends of the geometry the checker draws: the first and last points. */
function drawnEnds(text: string) {
  const lines = polylines(text, true);
  return lines.length ? [lines[0]![0], lines.at(-1)!.at(-1)] : undefined;
}

test("playback reads the same ends as the geometry the checker draws", () => {
  fc.assert(
    fc.property(path, ({ text }) => {
      const drawn = drawnEnds(text);
      if (drawn) expect(pathEnds(text)).toEqual(drawn);
    }),
    { numRuns: 100 },
  );
});

test.each([
  "M0 0 A10 10 0 0110 20",
  "M0 0a10 10 0 1 1 5 5",
  "M1e1 2E0 l3.5-.5.5.5",
  "M0 0 C1 2 3 4 5 6 S7 8 9 10 T11 12z",
  "m10 10 20 0 0 20 -20 0z",
])("playback and checker agree on %s", (text) => {
  expect(pathEnds(text)).toEqual(drawnEnds(text));
});
