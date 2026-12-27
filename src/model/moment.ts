import type { PlayerState, ResolvedMap } from "@metronforge/concept-map";

export interface Moment {
  time: number;
  state: PlayerState;
  dot?: { x: number; y: number; fail: boolean };
  hops: number;
  trail: string[];
  visited: string[];
  failed: string[];
  now?: string;
}

export interface Timeline {
  readonly scenario: number;
  readonly view: "step" | "all";
  readonly duration: number;
  readonly steps: readonly { id: string; start: number; end: number }[];
  at(time: number, drawn?: ResolvedMap): Moment;
}
