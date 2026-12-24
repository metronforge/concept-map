import { expect, it } from "vitest";
import { recorder } from "../../../src/trace/index.js";

const map = {
  nodes: { a: { label: "A" }, b: { label: "B" } },
  edges: {
    ab: { from: "a", to: "b" },
    alt: { from: "a", to: "b" },
    ba: { from: "b", to: "a" },
  },
};
const run = { id: "run", label: "Run" };

it("merges adjacent omissions, keeping only net changes and no omitted narration", () => {
  const rec = recorder(map);
  rec.hop("a", { a: [1] });
  rec.step("Hidden trip");
  rec.hop("b", { a: [2], z: false }, "hidden", { edge: "ab" });
  rec.hop("a", { b: 10 });
  rec.skip();
  rec.step("Hidden update");
  rec.hop("a", { z: true, a: [1] });
  rec.skip();
  rec.step("Visible");
  rec.hop("b", { b: 10 }, "visible", { edge: "alt" });
  const short = rec.scenario({
    ...run,
    gap: (n) => ({ title: `${n} turns`, text: "Continue" }),
  });
  expect(short.variables).toEqual(["a", "z", "b"]);
  expect(short.steps[1]).toEqual({
    id: "step-2",
    title: "2 turns",
    text: "Continue",
    current: ["a"],
    show: [],
    edges: [],
    log: [],
  });
  expect(short.flow[1]).toEqual({
    node: "a",
    step: "step-2",
    log: [],
    set: { z: true, b: 10 },
  });
  expect(short.steps[2].show).toEqual(["b"]);
  expect(short.flow[2].set).toBeUndefined();
  expect(rec.scenario(run).steps[1].title).toBe("Skipped 2 steps");
});

it("shortens only consecutive alike routes and numbers repeats in final order", () => {
  const rec = recorder(map);
  rec.hop("a");
  for (const edge of ["ab", "ab", "ab", "alt", "ab", "ab"]) {
    rec.step(edge);
    rec.hop("b", {}, [], { edge });
    rec.hop("a");
  }
  const result = rec.scenario({
    ...run,
    shorten: { first: 1, last: 1 },
    repeat: ["ab"],
  });
  expect(result.steps.map((s) => s.title)).toEqual([
    "A",
    "ab",
    "Skipped 1 step",
    "ab",
    "alt",
    "ab",
    "ab",
  ]);
  expect(result.repeatBadges).toEqual(
    [2, 4, 6, 7].map((i) => ({ step: `step-${i}`, edge: "ab" })),
  );
  expect(rec.scenario(run).flow).toHaveLength(13);
  expect(() =>
    rec.scenario({ ...run, shorten: { first: -1, last: 1 } }),
  ).toThrow(/non-negative/);
});

it("counts the gap as one hop and allows exactly 200 after skipping", () => {
  const rec = recorder(map);
  for (let i = 0; i < 200; i++) rec.hop("a");
  expect(rec.scenario(run).flow).toHaveLength(200);
  rec.skip();
  rec.hop("a");
  expect(() => rec.scenario(run)).toThrow(
    /200.*smaller input.*skip\(\).*shorten/,
  );
  rec.skip();
  expect(rec.scenario(run).flow).toHaveLength(200);
});

it("caps the raw run separately and can shorten it after a refused hop", () => {
  const rec = recorder(map);
  for (let i = 1; i <= 100_000; i++) rec.hop("a", { i });
  expect(() => rec.hop("a")).toThrow(/100001.*100,000/);
  const result = rec.scenario({ ...run, shorten: { first: 1, last: 1 } });
  expect(result.flow.map((h) => h.set)).toEqual([
    { i: 1 },
    { i: 99999 },
    { i: 100000 },
  ]);
});
