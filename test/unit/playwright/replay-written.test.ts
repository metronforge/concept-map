import { expect, test } from "vitest";
import { draw, run } from "./replay-drawing.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import { visit } from "./draft-cases.js";
const open = visit("open", "/");
const click = visit("click", "Go");
const written = `
entity Test {}
entity Button { done: boolean = false }
test: Test
go: Button "Go"
op click(b: Button) by t: Test { requires not b.done effect b.done := true }
scenario "Go" { start { go.done = false } end "Done" { go.done } }
`;

test("a written refusal keeps the prefix and says what the run did", () => {
  const { steps } = draw(
    written,
    run([click, click, click]),
    "Refused: Click Go",
    2,
  );
  expect(steps[0].changes).toHaveLength(1);
  expect(steps[1]).toMatchObject({
    actual: "The run did this step",
    refused: "not b.done",
  });
});

test("a recorded failure takes precedence over the usual refusal text", () => {
  const { steps } = draw(
    written,
    run([click, { ...click, failed: true }], "failed"),
    "Refused: Click Go",
    2,
  );
  expect(steps[1].actual).toBe("Action did not finish after 0.0 s");
});

test("an automatic request link keeps its observed outcome", () => {
  const api = `entity Test {}
entity Api {}
test: Test
api: Api "/reset"
op call(a: Api) by t: Test { requires false outcome ok {} outcome failed {} }
scenario "Request" { end "Done" { true } }`;
  const { steps } = draw(
    api,
    run([
      {
        action: "call",
        target: { method: "GET", path: "/reset", from: "test" },
        response: 503,
        start: 0,
        duration: 20,
        steps: [],
        failed: false,
      },
    ]),
    "Refused: GET /reset",
    1,
  );
  expect(steps[0]).toMatchObject({
    refused: "false",
    actual: "outcome failed",
  });
});

test.each(["rule", "evaluation", "outcome"])(
  "a written %s failure draws even the empty prefix",
  (kind) => {
    const model =
      kind === "rule"
        ? written + "\nrule safe = not go.done"
        : written
            .replace("entity Button {", "entity Button { peer: Button? ")
            .replace(
              "requires not b.done effect b.done := true",
              kind === "evaluation"
                ? "requires b.peer.done"
                : "outcome first {} outcome second {}",
            );
    const { source } = draw(model, run([click]), "Stopped before Click Go", 0);
    expect(source).toContain("go.done = false");
  },
);

test("a written run misses the authored end", () => {
  draw(
    written.replace('end "Done" { go.done }', 'end "Done" { false }'),
    run([click]),
    "The test finished, but the process did not",
    1,
  );
});
test("a written run can fail after a step without reaching an end", () => {
  const result = draw(
    written.replace('end "Done" { go.done }', 'end "Done" { false }'),
    run([click], "failed"),
    "Stopped after Click Go",
    1,
    true,
  );
  expect(result.source).not.toContain("actual");
  expect(
    makeReplay(programFromSource(written), run([open]), {}, "model.cmp").source,
  ).toBeUndefined();
});

test("a status linked as refused gets no actual even at the recorded failure", () => {
  const model = programFromSource(`entity Api {}
api: Api
op send(a: Api) { requires false }
scenario "Call" { view states api end "Done" { true } }`);
  const request = run(
    [
      {
        action: "call",
        target: { method: "GET", path: "/api", from: "test" },
        response: 401,
        failed: true,
        duration: 10,
        start: 0,
        steps: [],
      },
    ],
    "failed",
  );
  const rules = {
    steps: {
      Send: {
        events: ["GET /api"],
        call: "send(api)",
        status: { "401": "refused" },
      },
    },
  };
  const result = makeReplay(model, request, rules, "model.cmp");
  expect(result.ok).toBe(true);
  expect(result.source).toContain("send(api) refused");
  expect(result.source).not.toContain("actual");
});
