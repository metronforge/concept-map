import { test, expect } from "@playwright/test";

// A real MutationObserver and real mount are needed to prove inline recovery.
test("corrected inline JSON recovers from a mount failure with one player", async ({
  page,
}) => {
  await page.goto("/integration/");
  const result = await page.evaluate(async () => {
    const entry = "/assets/integration.js";
    const { ConceptMapElement } = await import(entry);
    const map = JSON.parse(
      document.querySelector("#server script")!.textContent!,
    );
    const el = new ConceptMapElement();
    el.map = map;
    document.body.append(el);
    await el.ready;
    const old = el.player;
    const oldRoot = old.root;
    el.map = undefined;
    await el.ready;
    const script = document.createElement("script");
    script.type = "application/json";
    const broken = structuredClone(map);
    // Structural validation accepts the reference; rendering the badge throws.
    broken.scenarios[0].display.nodeBadges = true;
    broken.scenarios[0].steps[0].current = ["missing"];
    broken.scenarios[0].steps[0].edges = [];
    script.textContent = JSON.stringify(broken);
    let errors = 0;
    let readyEvents = 0;
    el.addEventListener("maperror", () => errors++);
    el.addEventListener("mapready", () => readyEvents++);
    el.append(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const failed = await el.ready.then(
      () => false,
      () => true,
    );
    const failedReady = el.ready;
    const inactive = el.player === undefined;
    let changes = 0;
    oldRoot.addEventListener("mapchange", () => changes++);
    oldRoot.querySelector<HTMLButtonElement>('[data-role="next"]')!.click();
    old.dispatch({ type: "next" });
    const leakedChanges = changes;
    const oldStep = old.state.step;
    script.textContent = JSON.stringify(map);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const freshReady = el.ready !== failedReady;
    await el.ready;
    const recovered = el.player;
    await new Promise((resolve) => setTimeout(resolve, 0));
    const stable = el.player === recovered && el.ready !== failedReady;
    el.querySelector<HTMLButtonElement>('[data-role="next"]')!.click();
    const step = recovered.state.step;
    el.remove();
    document.body.append(el);
    await el.ready;
    const reconnected = el.player !== recovered;
    recovered.dispatch({ type: "next" });
    el.remove();
    return {
      failed,
      inactive,
      freshReady,
      stable,
      errors,
      readyEvents,
      leakedChanges,
      oldStep,
      step,
      reconnected,
    };
  });
  expect(result).toEqual({
    failed: true,
    inactive: true,
    freshReady: true,
    stable: true,
    errors: 1,
    readyEvents: 2,
    leakedChanges: 0,
    oldStep: 0,
    step: 1,
    reconnected: true,
  });
});
