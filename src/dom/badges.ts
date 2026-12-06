import type { Action, PlayerState } from "../model/state.js";

/** The part of the player a badge needs (structural, to avoid an import cycle). */
interface BadgeHost {
  readonly state: PlayerState;
  readonly root: HTMLElement;
  dispatch(action: Action): void;
}

/** Activate a mounted SVG step badge without scrolling on Space. */
export function activateBadge(
  player: BadgeHost,
  event: KeyboardEvent,
): boolean {
  const badge =
    event.target instanceof Element
      ? event.target.closest<SVGElement>(".badge[data-go]")
      : null;
  if (!badge || (event.key !== "Enter" && event.key !== " ")) return false;
  event.preventDefault();
  player.dispatch({
    type: "concept",
    scenario: player.state.scenario,
    step: Number(badge.dataset.go),
  });
  player.root
    .querySelector<HTMLElement>(`[data-seg="${player.state.step}"]`)
    ?.focus({ preventScroll: true });
  return true;
}
