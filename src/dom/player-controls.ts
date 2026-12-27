import type {
  Action,
  PlayerState,
  ResolvedMap,
} from "@metronforge/concept-map";

interface Controls {
  root: HTMLElement;
  map: ResolvedMap;
  state: PlayerState;
  dispatch(action: Action): void;
  replay(): void;
}

export function clickControl(
  player: Controls,
  target: Element,
  event: MouseEvent,
) {
  const button = target.closest<HTMLElement>(
    "[data-scenario], [data-mode], [data-seg], [data-go], [data-role]",
  );
  if (!button || !player.root.contains(button) || button.matches(":disabled"))
    return;
  if (button.dataset.scenario !== undefined)
    player.dispatch({
      type: "scenario",
      index: player.map.scenarios.findIndex(
        (s) => s.id === button.dataset.scenario,
      ),
    });
  else if (button.dataset.mode === "step" || button.dataset.mode === "all")
    player.dispatch({ type: "mode", mode: button.dataset.mode });
  else if (button.dataset.seg !== undefined)
    player.dispatch({ type: "go", step: Number(button.dataset.seg) });
  else if (button.dataset.go !== undefined)
    player.dispatch({
      type: "concept",
      scenario: player.state.scenario,
      step: Number(button.dataset.go),
    });
  else if (button.dataset.role === "back") player.dispatch({ type: "back" });
  else if (button.dataset.role === "next") player.dispatch({ type: "next" });
  else if (button.dataset.role === "replay") player.replay();
  else if (button.dataset.role === "nextscenario") {
    event.preventDefault();
    player.dispatch({ type: "scenario", index: player.state.scenario + 1 });
  }
}
