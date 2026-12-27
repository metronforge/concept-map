import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import {
  loadProgram,
  parse,
  runAll,
  toSourceMap,
} from "../../../src/dsl/index.js";
import type { RunEvent } from "../../../src/schema/playwright-run.js";
import { calls, event, observed } from "./draft-cases.js";

test("names the group operation for its title and labels its map arrow perform", () => {
  const source = makeDraft(observed(), {
    groups: {
      "Sign in": { box: "Sign in", events: ["fill Email", "click Sign in"] },
    },
  });
  const program = loadProgram("example.cmp", () => source);
  expect(program.ops.some(({ name }) => name === "signIn")).toBe(true);
  expect(program.instances.some(({ name }) => name === "signInGroup")).toBe(
    true,
  );
  const map = toSourceMap(program, runAll(program));
  const edge = Object.values(map.edges).find(({ label }) => label === "signIn");
  expect(map.edgeKinds?.[edge?.kind ?? ""]?.label).toBe("perform");
});

test("uses check for Element and leaves the Group box without an icon", () => {
  const run = observed();
  run.events.push({
    ...event("see", "Order 7", 200),
    target: { role: "element", label: "Order 7" },
    steps: [],
  });
  const program = parse(makeDraft(run));
  expect(program.looks?.find(({ entity }) => entity === "Element")?.icon).toBe(
    "check",
  );
  expect(
    program.looks?.find(({ entity }) => entity === "Group")?.icon,
  ).toBeUndefined();
});

test("labels a failed end as expected", () => {
  const run = observed();
  run.status = "failed";
  run.events.push({ ...event("see", "Order 7", 200), failed: true });
  expect(makeDraft(run)).toContain('end "Expected: See Order 7"');
});

test("waits for assertion completion and prints fixed text for failure", () => {
  const run = observed();
  run.status = "failed";
  run.events = [
    { ...event("see", "Welcome", 5), duration: 1500, failed: true, steps: [] },
    { ...event("click", "Sign in", 10), duration: 905, steps: [] },
  ];
  const text = makeDraft(run);
  expect(text.indexOf('step "Click Sign in"')).toBeLessThan(
    text.indexOf('step "See Welcome"'),
  );
  expect(text).toContain('actual "Not there after 1.5 s"');
  expect(text).toContain('note "Took 0.9 s"');
  expect(text).toContain('end "Expected: See Welcome"');
});

test("preserves passed ends and uses a single decimal even for whole seconds", () => {
  const run = observed();
  run.events = [
    {
      ...event("see", "Order 7", 0),
      target: { role: "element", label: "Order 7" },
      duration: 1000,
      steps: [],
    } as RunEvent,
  ];
  const text = makeDraft(run);
  expect(text).toContain('end "See Order 7"');
  expect(text).toContain('note "Took 1.0 s"');
  expect(text).toContain("look Element icon check");
  expect(text).toContain('order7: Element "Order 7"');
});

test("disambiguates camelCase names and names redacted targets in rules", () => {
  const run = observed();
  const ordered: RunEvent[] = [
    "Load orders",
    "end",
    "5 things",
    "Éléments",
    "Load orders",
  ].map((label, i) => ({
    ...event("click", label, i),
    target: { role: i === 4 ? "element" : "button", label },
    steps: [],
  }));
  run.events = [
    ...ordered,
    {
      ...calls[0]!,
      target: { method: "GET", path: "/orders/…", from: "page" },
    } as RunEvent,
  ];
  const source = makeDraft(run, { names: { "GET /orders/…": "Orders" } });
  expect(source).toContain('loadOrders: Button "Load orders"');
  expect(source).toContain('endButton: Button "end"');
  expect(source).toContain('button5Things: Button "5 things"');
  expect(source).toContain('elements: Button "Éléments"');
  expect(source).toContain('loadOrdersElement: Element "Load orders"');
  expect(source).toContain('orders: Api "Orders"');
  expect(source).toContain('test: Test "Test"');
});
