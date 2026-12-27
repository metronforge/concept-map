import { expect, test } from "vitest";
import { clickControl } from "../../src/dom/player-controls.js";
import { resolvedFixture } from "./fixtures/map.js";

test("the current view produces no reader action", () => {
  const mode = { dataset: { mode: "step" }, matches: () => false };
  expect(
    clickControl(
      {
        root: { contains: () => true } as unknown as HTMLElement,
        map: resolvedFixture(),
        state: { step: 0, scenario: 0, mode: "step" },
      },
      { closest: () => mode } as unknown as Element,
      {} as MouseEvent,
    ),
  ).toBeUndefined();
});
