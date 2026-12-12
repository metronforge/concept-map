import { expect, it } from "vitest";
import {
  isVisitContact,
  placementHard,
} from "../../../../src/layout/stages/visit-contacts.js";
import { choosePresentation } from "../../../../src/layout/stages/presentation.js";
import type { Contact } from "../../../../src/layout/stages/quality.js";

const contact = (a: string, b: string): Contact => ({
  a,
  b,
  band: "defect",
  gap: -1,
});

it("treats visit numbers against boxes and numbers as visit contacts, not against labels", () => {
  expect(isVisitContact(contact("node:b", "node-step:0:s"))).toBe(true);
  expect(isVisitContact(contact("node-row-end:a", "node-step:0:s"))).toBe(true);
  expect(isVisitContact(contact("node-step:0:s", "step:e"))).toBe(true);
  expect(isVisitContact(contact("callout:1", "node-step:0:s"))).toBe(true);
  expect(isVisitContact(contact("label:e", "node-step:0:s"))).toBe(false);
  expect(isVisitContact(contact("node:b", "step:e"))).toBe(false);
});

it("leaves visit contacts out of the hard count layout weighs", () => {
  const report = {
    hard: 3,
    steps: {
      labels: [contact("label:e", "node-step:0:s")],
      boxes: [contact("node:b", "node-step:0:s"), contact("node:b", "step:e")],
      steps: [
        { ...contact("node-step:0:s", "step:f"), band: "tight" as const },
      ],
    },
  };
  expect(placementHard(report)).toBe(2);
  expect(placementHard({ hard: 4 })).toBe(4);
  expect(
    choosePresentation(
      { wide: { ...report, hard: 1, steps: { ...report.steps, labels: [] } } },
      40,
    ).presentation,
  ).toBe("wide");
});
