import { expect, test } from "vitest";
import { compareCase } from "../../../scripts/sketches/baseline-comparison.mjs";

const name = "elk-39/0-1";
const a = 'contact["badge:a","node:b"]';
const b = 'ink["label:x","node:y"]';
const pair = (depth: number, allowance = 0, band = "defect") => ({
  band,
  depth,
  allowance,
});
const before = {
  pairs: { [a]: pair(1), [b]: pair(2) },
  viewport: ["node-text:a:0"],
  broken: [],
  rawHard: 1,
  refinedHard: 1,
  rawCrossings: 2,
  refinedCrossings: 2,
  withinRank: 3,
  rank: 9,
  pinDistance: 7.001,
  bends: 6,
};

function compare(changes: Partial<typeof before>) {
  return compareCase(name, before, { ...before, ...changes });
}

test("unchanged passes without output", () => {
  expect(compare({})).toEqual({ failures: [], improvements: [] });
});

test("visit contacts and shared segments remain diagnostic", () => {
  const visits = { 'contact["node-step:0:start","node:b"]': pair(0.5) };
  const shared = { 'shared["ab","cd"]': 2 };
  expect(compareCase(name, before, { ...before, visits, shared })).toEqual({
    failures: [],
    improvements: [],
  });
});

test("a new tight contact fails even with fewer defects", () => {
  const id = 'contact["label:c","line:d"]';
  const pairs = { ...before.pairs, [id]: pair(-0.2, 0, "tight") };
  expect(compare({ pairs, rawHard: 0 }).failures).toEqual([
    `${name} new fact ${id}`,
  ]);
});

test("a new node text viewport id fails at the same count", () => {
  expect(compare({ viewport: ["node-text:a:1"] }).failures).toEqual([
    `${name} new fact node-text:a:1`,
  ]);
});

test("entering the defect band fails even for equal rounded depths", () => {
  const tight = { ...before, pairs: { [a]: pair(0.0999, 0, "tight") } };
  const defect = { ...before, pairs: { [a]: pair(0.1001) } };
  expect(compareCase(name, tight, defect).failures).toEqual([
    `${name} entered defect band ${a}`,
  ]);
});

test("pair depth uses the tolerance and both allowances, without rounding", () => {
  const base = { ...before, pairs: { [a]: pair(1, 0.02), [b]: pair(2) } };
  const changed = (depth: number) => ({
    ...before,
    pairs: { [a]: pair(depth, 0.03), [b]: pair(1) },
  });
  expect(compareCase(name, base, changed(1.15)).failures).toEqual([]);
  expect(compareCase(name, base, changed(1.15001)).failures).toEqual([
    `${name} deeper ${a} 1 -> 1.15001`,
  ]);
});

test("the total gets one allowance for the drawing, not one per fact", () => {
  const base = { ...before, pairs: { [a]: pair(1, 0.02), [b]: pair(2, 0.02) } };
  const changed = (depth: number) => ({
    ...before,
    pairs: { [a]: pair(1.08, 0.03), [b]: pair(depth, 0.03) },
  });
  expect(compareCase(name, base, changed(2.06)).failures).toEqual([]);
  expect(compareCase(name, base, changed(2.08)).failures).toEqual([
    `${name} total depth 3 -> 3.16 ${a} ${b}`,
  ]);
});

test("a wider clear gap cannot cancel two deeper overlaps", () => {
  const gap = pair(-0.01, 0, "tight");
  const base = { ...before, pairs: { ...before.pairs, gap } };
  const pairs = {
    [a]: pair(1.08),
    [b]: pair(2.08),
    gap: pair(-0.2, 0, "tight"),
  };
  expect(compareCase(name, base, { ...before, pairs }).failures).toEqual([
    `${name} total depth 3 -> 3.16 ${a} ${b}`,
  ]);
});

test.each([
  ["rawHard", 2],
  ["refinedHard", 2],
  ["rawCrossings", 3],
  ["refinedCrossings", 3],
  ["withinRank", 2],
  ["rank", 8],
  ["pinDistance", 7.002],
  ["bends", 7],
] as const)("a gain elsewhere cannot hide worse %s", (key, value) => {
  const gain = key === "rank" ? { rawHard: 0 } : { rank: 10 };
  expect(compare({ ...gain, [key]: value }).failures).toEqual([
    `${name} worse ${key} ${before[key]} -> ${value}`,
  ]);
});

test("a broken required constraint always fails", () => {
  const broken = { ...before, broken: ["constraint:lanes"] };
  expect(compareCase(name, broken, broken).failures).toEqual([
    `${name} broken required constraint constraint:lanes`,
  ]);
  expect(compareCase(name, broken, before).improvements).toEqual([
    `improved: ${name} constraint:lanes broken -> holds`,
  ]);
});

test("a missing case on either side fails", () => {
  expect(compareCase(name, undefined, before).failures).toEqual([
    `${name} missing baseline case`,
  ]);
  expect(compareCase(name, before, undefined).failures).toEqual([
    `${name} missing drawing case`,
  ]);
});

test("improvements are listed with the case, measure and both values", () => {
  expect(compare({ withinRank: 4, bends: 5 })).toEqual({
    failures: [],
    improvements: [
      `improved: ${name} withinRank 3 -> 4`,
      `improved: ${name} bends 6 -> 5`,
    ],
  });
});

test("clearing a contact and a viewport failure is an improvement", () => {
  const result = compare({ pairs: { [a]: pair(1) }, viewport: [] });
  expect(result.failures).toEqual([]);
  expect(result.improvements).toContain(
    `improved: ${name} ${b} defect -> clear`,
  );
  expect(result.improvements).toContain(
    `improved: ${name} node-text:a:0 outside -> inside`,
  );
});
