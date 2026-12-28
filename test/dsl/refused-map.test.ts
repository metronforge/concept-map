import { expect, test } from "vitest";
import { runAll, toSourceMap } from "../../src/dsl/index.js";
import { programFromSource } from "../../src/dsl/program.js";
import { source } from "./refused-source.js";

function mapSource(view: string): string {
  return (
    source(view, 'actual "the call went through" note "Needs approval"') +
    `
scenario "Allowed" {
  view ${view}
  start { deleteCall.approved = true refused.owner = deleteCall }
  step "Named outcome": run(deleteCall) by refused outcome refused
}
scenario "Normal" {
  view ${view}
  start { deleteCall.approved = true }
  step "Normal outcome": run(deleteCall) by refused
}
`
  );
}

test.each(["interaction", "states deleteCall"])(
  "draws the refusal in %s",
  (view) => {
    const program = programFromSource(mapSource(view));
    const map = toSourceMap(program, runAll(program));
    const [denied, named, ordinary] = map.scenarios.map(
      ({ steps }) => steps[steps.length - 1]!,
    );
    const [edge] = denied!.edges!;
    const arrow = map.edges[edge!]!;
    expect(arrow).toMatchObject({ label: "run refused", dashed: true });
    expect(arrow).not.toHaveProperty("kind");
    expect(named!.edges).not.toContain(edge);
    expect(ordinary!.edges).not.toContain(edge);
    expect(map.edges[named!.edges![0]!]).toHaveProperty(
      "label",
      "run / refused",
    );
    expect(denied!.text).toBe(
      "Refused: deleteCall.approved is false. Nothing changes. **Expected:** refused. **Actual:** the call went through. *Needs approval* Reached **Unchanged**.",
    );
    if (view === "interaction")
      expect(arrow).toMatchObject({ from: "refused", to: "deletecall" });
    else expect(arrow.from).toBe(arrow.to);
  },
);

test.each(["interaction", "states deleteCall", "states"])(
  "explains a performerless refusal in %s",
  (view) => {
    const program = programFromSource(
      source(view)
        .replace(" by a: Agent", "")
        .replace("by refused refused", "refused")
        .replace("a.owner != none", "true")
        .replace("a.owner == none", "false"),
    );
    const map = toSourceMap(program, runAll(program));
    if (view === "interaction") expect(Object.values(map.edges)).toEqual([]);
    else {
      const [loop] = Object.values(map.edges);
      expect(Object.values(map.edges)).toHaveLength(1);
      expect(loop).toMatchObject({
        label: "run refused",
        from: loop.to,
        dashed: true,
      });
    }
    expect(map.scenarios[0]!.steps.at(-1)!.text).toContain(
      "Refused: deleteCall.approved is false.",
    );
  },
);

test.each(["interaction", "states"])(
  "separates refusals from calls without outcomes in %s",
  (view) => {
    const program = programFromSource(`
entity Call { approved: boolean = false }
entity Agent {}
call: Call
agent: Agent
op run(c: Call) by a: Agent { requires c.approved }
arrow run "Call" line dashed
scenario "Denied" { view ${view} step "Denied": run(call) by agent refused }
scenario "Accepted" { view ${view === "states" ? "states call" : view} start { call.approved = true } step "Ran": run(call) by agent }
`);
    const map = toSourceMap(program, runAll(program));
    const [refusal, normal] = Object.values(map.edges);
    expect(refusal).toMatchObject({ label: "run refused", dashed: true });
    expect(normal).toMatchObject({ label: "run", kind: "run" });
    expect(normal).not.toHaveProperty("dashed");
  },
);

test("uses the failed-requires facts and shows at most four", () => {
  const program = programFromSource(`
entity Call {
  one: boolean = false
  two: boolean = false
  three: boolean = false
  four: boolean = false
  five: boolean = false
}
call: Call
op run(c: Call) { requires c.one or c.two or c.three or c.four or c.five }
scenario "Call" { step "Denied": run(call) refused }
`);
  const map = toSourceMap(program, runAll(program));
  expect(map.scenarios[0]!.steps[0]!.text).toBe(
    "Refused: call.one is false; call.two is false; call.three is false; call.four is false; … Nothing changes.",
  );
});

test.each([
  ["c.approved", "Delete files.approved is false"],
  ["c.done == false", "Delete files.done is true"],
  ["c.owner == none", "Delete files.owner is Review\\*er\\`"],
  ["false", "false is false"],
])("describes a refusal from %s using map labels", (condition, reason) => {
  const text = `
entity Agent {}
entity Call {
  approved: boolean = false
  done: boolean = true
  owner: Agent?
}
del: Call "Delete files"
agent: Agent "Review*er\x60"
op run(c: Call) { requires ${condition} }
scenario "Call" {
  start { del.owner = agent }
  step "Denied": run(del) refused
}
`;
  const program = programFromSource(text);
  const traces = runAll(program);
  expect(traces[0]!.steps[0]!.refused).toBe(condition);
  expect(toSourceMap(program, traces).scenarios[0]!.steps[0]!.text).toBe(
    `Refused: ${reason}. Nothing changes.`,
  );
  const ordinary = programFromSource(
    text.replace("run(del) refused", "run(del)"),
  );
  expect(() => runAll(ordinary)).toThrow(
    condition === "c.owner == none"
      ? /precondition failed: c.owner == none \(del.owner is agent\)/
      : /precondition failed:/,
  );
});
