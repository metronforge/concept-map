import { viewport } from "../schema/viewport.js";
import type { PlayerState } from "../model/state.js";
import type { SvgDom } from "./svgDom.js";
import type { ResolvedMap } from "../schema.js";

/** Keep one width's candidate and ignore superseded or destroyed requests. */
export class NarrowLayout {
  private entry?: { width: number; map?: ResolvedMap };
  constructor(
    private readonly load: (
      widthEm: number,
    ) => Promise<ResolvedMap | undefined>,
    private readonly signal: AbortSignal,
    private readonly ready: () => void,
    private readonly target: EventTarget,
  ) {}

  get(width: number): ResolvedMap | undefined {
    if (this.signal.aborted) return;
    if (this.entry?.width === width) return this.entry.map;
    const entry = (this.entry = { width });
    void Promise.resolve()
      .then(() => {
        if (!this.signal.aborted && this.entry === entry)
          return this.load(width);
      })
      .then(
        (map) => {
          if (this.signal.aborted || this.entry !== entry) return;
          this.entry.map = map;
          this.ready();
        },
        (detail: unknown) => {
          if (!this.signal.aborted && this.entry === entry)
            this.target.dispatchEvent(
              new CustomEvent("maperror", { detail, bubbles: true }),
            );
        },
      );
    return undefined;
  }
}

/** Measure a narrow candidate at page-sized text before the hard check. */
export function probe(svg: SVGSVGElement, narrow: NarrowLayout, width: number) {
  const map = narrow.get(width);
  if (map)
    svg.setAttribute(
      "font-size",
      String(Math.max(10.5, viewport(map.viewBox)[2] / width)),
    );
  return map;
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
