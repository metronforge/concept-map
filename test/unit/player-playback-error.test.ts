import { expect, test, vi } from "vitest";
import { MapPlayer } from "../../src/dom/player";
import type { FlowHooks } from "../../src/dom/animator";
import { resolvedFixture } from "./fixtures/map";

const drawing = vi.hoisted(() => ({
  clearFlow: vi.fn(),
  tokenFailure: vi.fn(),
  trail: vi.fn(),
}));

vi.mock("../../src/dom/svgDom.js", () => ({
  SvgDom: class {
    edges = { ab: { classList: { add: drawing.trail } } };
    applyFrame() {}
    clearFlow = drawing.clearFlow;
    tokenFailure = drawing.tokenFailure;
  },
}));
vi.mock("../../src/dom/panelDom.js", () => ({
  PanelDom: class {
    applyFrame() {}
    setLog() {}
    markStep() {}
  },
}));
vi.mock("../../src/dom/geometry.js", () => ({
  geometry: () => ({ pathLength: () => 60 }),
  sizeLabels: () => {},
}));
vi.mock("../../src/dom/resize.js", () => ({
  observeDrawing: () => {},
}));

function playerWithRejectingAnimator() {
  const root = Object.assign(new EventTarget(), {
    ownerDocument: { defaultView: new EventTarget() },
    querySelector: () => null,
    querySelectorAll: () => [],
  });
  const errors = vi.fn();
  root.addEventListener("maperror", errors);
  function playback(hooks: FlowHooks) {
    const { promise: finished, reject } = Promise.withResolvers<void>();
    return { finished, reject, hooks, stop: vi.fn() };
  }
  const plays: ReturnType<typeof playback>[] = [];
  const player = new MapPlayer(
    root as unknown as HTMLElement,
    resolvedFixture(),
    {
      reducedMotion: false,
      animator: {
        play(plan, hooks) {
          const run = playback(hooks);
          plays.push(run);
          hooks.onHopStart?.(1);
          const travel = plan.segments.find(
            (segment) => segment.type === "travel",
          )!;
          hooks.onSegment?.(travel);
          return run;
        },
      },
    },
  );
  player.dispatch({ type: "mode", mode: "all" });
  return { player, plays, errors };
}

test("reports the active failure once, clears playback, and allows replay and reset", async () => {
  const { player, plays, errors } = playerWithRejectingAnimator();
  const cause = new Error("animation rejected");
  const clearCount = drawing.clearFlow.mock.calls.length;
  expect(drawing.trail).toHaveBeenLastCalledWith("trail");
  plays[0].reject(cause);
  await Promise.resolve();
  expect(errors).toHaveBeenCalledTimes(1);
  const event = errors.mock.calls[0][0] as CustomEvent<Error>;
  expect(event.bubbles).toBe(true);
  expect(event.detail).toBeInstanceOf(Error);
  expect(event.detail.message).toBe("animation failed for hop 2");
  expect(event.detail.cause).toBe(cause);
  expect(drawing.clearFlow).toHaveBeenCalledTimes(clearCount + 1);
  expect(plays[0].stop).toHaveBeenCalledTimes(1);

  player.replay();
  expect(plays).toHaveLength(2);
  expect(plays[0].stop).toHaveBeenCalledTimes(1);
  player.dispatch({ type: "reset" });
  expect(player.state.step).toBe(0);
  player.destroy();
});

test.each(["cancel", "replay", "destroy"] as const)(
  "ignores a stale failure after %s",
  async (action) => {
    const { player, plays, errors } = playerWithRejectingAnimator();
    if (action === "cancel") player.dispatch({ type: "mode", mode: "step" });
    if (action === "replay") player.replay();
    if (action === "destroy") player.destroy();
    const clearCount = drawing.clearFlow.mock.calls.length;

    plays[0].reject(new Error("stale animation"));
    await Promise.resolve();
    expect(errors).not.toHaveBeenCalled();
    expect(drawing.clearFlow).toHaveBeenCalledTimes(clearCount);
    if (action === "replay") expect(plays[1].stop).not.toHaveBeenCalled();
    player.destroy();
  },
);
