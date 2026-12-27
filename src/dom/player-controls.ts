import type {
  Action,
  PlayerState,
  ResolvedMap,
} from "@metronforge/concept-map";

interface Controls {
  root: HTMLElement;
  map: ResolvedMap;
  state: PlayerState;
}

export function clickControl(
  player: Controls,
  target: Element,
  event: MouseEvent,
): Action | "replay" | undefined {
  const button = target.closest<HTMLElement>(
    "[data-scenario], [data-mode], [data-seg], [data-go], [data-role]",
  );
  if (!button || !player.root.contains(button) || button.matches(":disabled"))
    return;
  if (button.dataset.scenario !== undefined)
    return {
      type: "scenario",
      index: player.map.scenarios.findIndex(
        (s) => s.id === button.dataset.scenario,
      ),
    };
  else if (button.dataset.mode === "step" || button.dataset.mode === "all")
    return player.state.mode === button.dataset.mode
      ? undefined
      : { type: "mode", mode: button.dataset.mode };
  else if (button.dataset.seg !== undefined)
    return { type: "go", step: Number(button.dataset.seg) };
  else if (button.dataset.go !== undefined)
    return {
      type: "concept",
      scenario: player.state.scenario,
      step: Number(button.dataset.go),
    };
  else if (button.dataset.role === "back") return { type: "back" };
  else if (button.dataset.role === "next") return { type: "next" };
  else if (button.dataset.role === "replay") return "replay";
  else if (button.dataset.role === "nextscenario") {
    event.preventDefault();
    return { type: "scenario", index: player.state.scenario + 1 };
  }
}

export function pressControl(root: HTMLElement, key: string, value: string) {
  root
    .querySelectorAll<HTMLElement>(`[data-${key}]`)
    .forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset[key] === value),
      ),
    );
}

export function keyControl(
  mode: PlayerState["mode"],
  event: KeyboardEvent,
): Action | undefined {
  if (
    mode !== "step" ||
    (event.target instanceof Element &&
      event.target.closest("input, textarea, select"))
  )
    return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    return { type: event.key === "ArrowRight" ? "next" : "back" };
  }
}
