import * as fc from "fast-check";
import { expect, test } from "vitest";
import { runAll, toSourceMap } from "../../src/dsl/index.js";
import type { Val } from "../../src/dsl/index.js";
import { programFromSource } from "../../src/dsl/program.js";

const model = (view: string, start: string, steps: string) => `
value Mark = tagged | clear
entity Tray {}
entity Sample {
  inside: Tray?
  mark: Mark?
  marks: set of Mark
  count: number
  words: text
}
op clean(s: Sample) {
  effect s.inside := none
  effect s.mark := none
  effect s.marks := {}
}
op tally(s: Sample, n: number) {
  effect s.inside := none
  effect s.count := n
}
op test(s: Sample) {
  outcome passed when s.inside == none { effect s.inside := none }
}
op move(s: Sample, t: Tray?) { effect s.inside := t }
op write(s: Sample, words: text) { effect s.words := words }
op fill(s: Sample, t: Tray?, m: Mark?, all: set of Mark, n: number) {
  effect s.inside := t
  effect s.mark := m
  effect s.marks := all
  effect s.count := n
}
sample: Sample
left: Tray "Tray"
right: Tray "Tray"
scenario "Lab" {
  view ${view}
  ${start}
  ${steps}
}`;

function story(view: string, start: string, steps: string) {
  const program = programFromSource(model(view, start, steps));
  const traces = runAll(program);
  const scenario = toSourceMap(program, traces).scenarios[0]!;
  const offset = scenario.steps.length - traces[0]!.steps.length;
  return { trace: traces[0]!, scenario, steps: scenario.steps.slice(offset) };
}

for (const view of ["interaction", "states sample"]) {
  test(`${view}: a step that only repeats empty values says that nothing changes`, () => {
    const { trace, scenario, steps } = story(
      view,
      "",
      `step "Clean": clean(sample)
  step "Test": test(sample) outcome passed`,
    );
    expect(steps.map(({ text }) => text)).toEqual([
      "Nothing changes.",
      "Nothing changes. Outcome: *passed*.",
    ]);
    expect(steps.map(({ log }) => log)).toEqual([[], []]);
    expect(scenario.flow?.flatMap((hop) => hop.log)).toEqual([]);

    // The trace, the highlight and the table keep every assignment.
    expect(trace.steps[0]!.changes.map(({ property }) => property)).toEqual([
      "inside",
      "mark",
      "marks",
    ]);
    expect(steps[0]!.current).not.toEqual([]);
    expect(scenario.variables).toEqual([
      "sample.inside",
      "sample.mark",
      "sample.marks",
    ]);
    expect(
      scenario.flow?.filter((hop) => hop.step === steps[0]!.id).at(-1)?.set,
    ).toEqual({
      "sample.inside": "none",
      "sample.mark": "none",
      "sample.marks": "{ }",
    });
  });

  test(`${view}: real changes stay, a first value included`, () => {
    const { steps } = story(
      view,
      "",
      `step "Tally": tally(sample, 5)
  step "Load": move(sample, left)
  step "Move": move(sample, right)
  step "Write": write(sample, "unset")`,
    );
    expect(steps.map(({ log }) => log)).toEqual([
      ["sample.count: unset → 5"],
      ["sample.inside: none → Tray"],
      // Two instances may share a label. The value is another one.
      ["sample.inside: Tray → Tray"],
      ["sample.words: unset → unset"],
    ]);
    expect(steps[0]!.text).toBe("sample.count: unset → 5.");
  });
}

const values = fc.record({
  inside: fc.constantFrom("none", "left", "right"),
  mark: fc.constantFrom("none", "tagged", "clear"),
  marks: fc.constantFrom("{}", "{tagged}", "{clear}", "{tagged, clear}"),
  count: fc.integer({ min: 0, max: 2 }).map(String),
});
const properties = ["inside", "mark", "marks", "count"] as const;

/** An optional property without a value reads as none, a set as empty. */
const seen = (value: Val | undefined, property: string) =>
  JSON.stringify(
    value ??
      (property === "marks" ? { set: [] } : property === "count" ? "-" : null),
  );

test("the text and the log list exactly the values that differ from the state before", () => {
  fc.assert(
    fc.property(
      fc.constantFrom("interaction", "states sample"),
      fc.option(values, { nil: undefined }),
      fc.array(values, { minLength: 1, maxLength: 5 }),
      (view, start, fills) => {
        const { trace, steps } = story(
          view,
          start === undefined
            ? ""
            : `start { ${properties.map((p) => `sample.${p} = ${start[p]}`).join("\n")} }`,
          fills
            .map(
              (v, i) =>
                `step "Fill ${i}": fill(sample, ${properties.map((p) => v[p]).join(", ")})`,
            )
            .join("\n"),
        );
        steps.forEach((step, i) => {
          const before = (trace.steps[i - 1]?.state ?? trace.start).sample;
          const after = trace.steps[i]!.state.sample;
          const changed = properties.filter(
            (p) => seen(before?.[p], p) !== seen(after?.[p], p),
          );
          const named = step.log!.map((line) => line.split(":")[0]);
          expect(named).toEqual(changed.map((p) => `sample.${p}`));
          expect(step.text).toBe(
            changed.length ? `${step.log!.join("; ")}.` : "Nothing changes.",
          );
        });
      },
    ),
    { numRuns: 150 },
  );
});
