import { viewport } from "../schema/viewport.js";
import type { PlayerState } from "../model/state.js";
import type { SvgDom } from "./svgDom.js";
import type { ResolvedMap } from "../schema.js";

type ShowPanel = (drawing: SvgDom, state: PlayerState) => ResolvedMap;

/** The lazy element adapter attaches the panel geometry to its own candidates. */
export const panelDrawing = Symbol();

/** Keep one width's candidate and ignore superseded or destroyed requests. */
export class NarrowLayout {
  panel?: ShowPanel;
  readonly #request: (width: number) => ResolvedMap | undefined;

  constructor(
    private readonly load: (
      widthEm: number,
    ) => Promise<ResolvedMap | undefined>,
    signal: AbortSignal,
    ready: () => void,
    target: EventTarget,
  ) {
    let current: { width: number; map?: ResolvedMap } | undefined;
    this.#request = (width) => {
      if (signal.aborted) return;
      if (current?.width === width) return current.map;
      const entry = (current = { width });
      const active = () => !signal.aborted && current === entry;
      void Promise.resolve()
        .then(() => {
          if (active()) return this.load(width);
        })
        .then(
          (map) => {
            if (active()) {
              current!.map = map;
              ready();
            }
          },
          (detail: unknown) => {
            if (active())
              target.dispatchEvent(
                new CustomEvent("maperror", { detail, bubbles: true }),
              );
          },
        );
    };
  }

  get(width: number) {
    return this.#request(width);
  }
}

/** Measure a narrow candidate at page-sized text before the hard check. */
export function probe(svg: SVGSVGElement, narrow: NarrowLayout, width: number) {
  const map: (ResolvedMap & { [panelDrawing]?: ShowPanel }) | undefined =
    narrow.get(width);
  if (map)
    svg.setAttribute(
      "font-size",
      String(Math.max(10.5, viewport(map.viewBox)[2] / width)),
    );
  // Never probe a panel drawing with its arrow labels visible.
  narrow.panel = map?.[panelDrawing];
  return narrow.panel ? undefined : map;
}

export function followStep(
  drawing: SvgDom,
  map: ResolvedMap,
  state: PlayerState,
  reduced: boolean,
) {
  const container = drawing.svg?.parentElement;
  if (
    !container ||
    state.mode !== "step" ||
    container.scrollWidth <= container.clientWidth
  )
    return;
  const node = map.scenarios[state.scenario].steps[state.step].current[0];
  if (node)
    drawing.nodes[node].querySelector("rect")!.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: reduced ? "auto" : "smooth",
    });
}
