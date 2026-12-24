import { expect, it } from "vitest";
import { recorder } from "../../../src/trace/index.js";

const graph = {
  nodes: { a: { label: "Start" }, b: { label: "End" }, c: { label: "Other" } },
  edges: { ab: { from: "a", to: "b" }, loop: { from: "b", to: "b" } },
};
const run = { id: "run", label: "Run" };

function journey() {
  const rec = recorder(graph);
  rec.hop("a");
  rec.hop("b", {}, ["one", "two"]);
  rec.step("Again", "Authored");
  rec.hop("b", {}, "three");
  rec.hop("b", {}, ["four", "five"], { edge: "loop" });
  rec.hop("a", {}, "failed", { edge: "ab", reverse: true, fail: true });
  return rec.scenario(run);
}

it("starts with implicit steps and records only the first appearance of each box", () => {
  const result = journey();
  expect(result.steps).toEqual([
    {
      id: "step-1",
      title: "Start",
      text: "",
      show: ["a"],
      current: ["a"],
      edges: [],
      log: [],
    },
    {
      id: "step-2",
      title: "End",
      text: "one; two",
      show: ["b"],
      current: ["b"],
      edges: ["ab"],
      log: ["one", "two"],
    },
    {
      id: "step-3",
      title: "Again",
      text: "Authored",
      show: [],
      current: ["a"],
      edges: ["loop", "ab"],
      log: ["three", "four", "five", "failed"],
    },
  ]);
});

it("distinguishes a stay from a self-loop and preserves a failed reverse hop", () => {
  const result = journey();
  expect(result.flow[2]).not.toHaveProperty("edge");
  expect(result.flow[3].edge).toBe("loop");
  expect(result.flow[4]).toEqual({
    node: "a",
    step: "step-3",
    edge: "ab",
    reverse: true,
    fail: true,
    log: ["failed"],
  });
  expect(result).not.toHaveProperty("variables");
  expect(result).not.toHaveProperty("repeatBadges");
});

it("rejects bad visits at the call without advancing the trace", () => {
  const rec = recorder(graph);
  expect(() => rec.hop("constructor")).toThrow(/Hop 1.*unknown box/);
  expect(() => rec.hop("b", {}, [], { edge: "ab" })).toThrow(/Hop 1.*ab/);
  rec.hop("b");
  expect(() => rec.hop("c")).toThrow(/Hop 2.*no arrow/);
  expect(() => rec.hop("a")).toThrow(/Hop 2.*no arrow/);
  expect(() => rec.hop("a", {}, [], { reverse: true })).toThrow(
    /Hop 2.*reverse/,
  );
  for (const edge of ["loop", "unknown", "ab"])
    expect(() => rec.hop("a", {}, [], { edge })).toThrow(
      /Hop 2.*does not join/,
    );
  rec.hop("a", {}, [], { edge: "ab", reverse: true });
  expect(rec.scenario(run).flow).toHaveLength(2);
});

it("requires an explicit choice between parallel arrows", () => {
  const rec = recorder({
    ...graph,
    edges: { ...graph.edges, second: graph.edges.ab },
  });
  rec.hop("a");
  expect(() => rec.hop("b")).toThrow(/Hop 2.*several arrows/);
  rec.hop("b", {}, [], { edge: "second" });
  expect(rec.scenario(run).flow[1].edge).toBe("second");
});

it("owns values and log lines, compares lists by content and forgets no first uses", () => {
  const rec = recorder(graph);
  const list = [1, "two", false],
    lines = ["first"];
  rec.hop("a", { z: list, a: 1 }, lines);
  list.push(true);
  lines.push("later");
  rec.hop("a", { z: [1, "two", false], a: 1 });
  rec.hop("a", { y: 0, z: list });
  const actual = rec.scenario(run);
  expect(actual.variables).toEqual(["z", "a", "y"]);
  expect(actual.flow.map((h) => h.set)).toEqual([
    { z: [1, "two", false], a: 1 },
    undefined,
    { y: 0, z: list },
  ]);
  expect(actual.flow[0].log).toEqual(["first"]);
  const before = structuredClone(actual);
  actual.flow[0].log.push("changed");
  (actual.flow[0].set!.z as unknown[]).pop();
  expect(rec.scenario(run)).toEqual(before);
});

it("names the hop for a list over 12 and for invalid values", () => {
  const rec = recorder(graph);
  rec.hop("a", { x: Array(12).fill(1) });
  expect(() => rec.hop("b", { x: Array(13).fill(1) })).toThrow(/Hop 2.*12/);
  expect(() => rec.hop("b", { x: NaN })).toThrow(/Hop 2.*x/);
  expect(() => rec.hop("b", { "1a": false })).toThrow(/Hop 2.*1a/);
});

it("requires a step to skip and a hop to finish each step", () => {
  const rec = recorder(graph);
  expect(() => rec.skip()).toThrow(/first step/);
  expect(() => rec.scenario(run)).toThrow(/without steps/);
  rec.step("Empty");
  expect(() => rec.step("Next")).toThrow(/Step 1 has no hops/);
  expect(() => rec.scenario(run)).toThrow(/Step 1 has no hops/);
});

it("rejects a gap that would silently travel to a different box", () => {
  const rec = recorder(graph);
  rec.hop("a");
  rec.hop("b");
  rec.skip();
  expect(() => rec.scenario(run)).toThrow(/step 2.*end at "a"/);
});

it("numbers a repeated arrow once in a step that travels it several times", () => {
  const rec = recorder(graph);
  rec.step("Wait");
  rec.hop("b");
  for (let i = 0; i < 3; i++) rec.hop("b", {}, [], { edge: "loop" });
  const { flow, repeatBadges } = rec.scenario({ ...run, repeat: ["loop"] });
  expect(flow).toHaveLength(4);
  expect(repeatBadges).toEqual([{ edge: "loop", step: "step-1" }]);
});
