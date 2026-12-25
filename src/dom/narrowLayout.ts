import { viewport } from "../schema/viewport.js";
import type { PlayerState } from "../model/state.js";
import type { SvgDom } from "./svgDom.js";
import { sameContent } from "../schema/same-content.js";
import type { ResolvedMap } from "../schema.js";

type ShowPanel = (drawing: SvgDom, state: PlayerState) => ResolvedMap;

/** The lazy element adapter attaches the panel geometry to its own candidates. */
export const panelDrawing = Symbol();

/** Only the latest width can publish, even if a host ignores cancellation. */
export class NarrowLayout {
  panel?: ShowPanel;
  #current?: { width: number; pending?: AbortController; map?: ResolvedMap };

  constructor(
    private readonly load: (
      widthEm: number,
      signal: AbortSignal,
    ) => Promise<ResolvedMap | undefined>,
    private readonly signal: AbortSignal,
    private readonly ready: () => void,
    private readonly target: EventTarget,
  ) {
    signal.addEventListener("abort", () => this.cancelPending(), {
      once: true,
    });
  }

  static forMap(
    original: ResolvedMap,
    load: ConstructorParameters<typeof NarrowLayout>[0],
    signal: AbortSignal,
    ready: () => void,
    target: EventTarget,
  ) {
    const checked = checkedLoader(load, original);
    return new NarrowLayout(checked, signal, ready, target);
  }

  cancelPending() {
    const pending = this.#current?.pending;
    if (!pending) return;
    this.#current = undefined;
    pending.abort();
  }

  get cached() {
    return this.#current?.map;
  }

  get(width: number) {
    if (this.signal.aborted) return;
    if (this.#current?.width === width) return this.#current.map;
    const previous = this.#current?.pending;
    const pending = new AbortController();
    // An abort listener can synchronously request a third width.
    this.#current = { width, pending };
    previous?.abort();
    const { signal } = pending;
    void Promise.resolve()
      .then(() => (signal.aborted ? undefined : this.load(width, signal)))
      .then(
        (map) => {
          if (signal.aborted) return;
          this.#current = { width, map };
          this.ready();
        },
        (detail: unknown) => {
          if (signal.aborted) return;
          this.#current = { width };
          this.target.dispatchEvent(
            new CustomEvent("maperror", { detail, bubbles: true }),
          );
        },
      );
  }
}

/** Measure a narrow candidate at page-sized text before the hard check. */
export function probe(
  svg: SVGSVGElement,
  narrow: NarrowLayout,
  width: number,
  cachedOnly: boolean,
) {
  const map: (ResolvedMap & { [panelDrawing]?: ShowPanel }) | undefined =
    cachedOnly ? narrow.cached : narrow.get(width);
  if (map)
    svg.setAttribute(
      "font-size",
      String(Math.max(10.5, viewport(map.viewBox)[2] / width)),
    );
  // Never probe a panel drawing with its arrow labels visible.
  narrow.panel = map?.[panelDrawing];
  return narrow.panel ? ("panel" as const) : map;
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
    drawing.nodes[node].querySelector("rect,.outline")!.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: reduced ? "auto" : "smooth",
    });
}

/** Check the result before the request can populate the width cache. */
export function checkedLoader(
  load: ConstructorParameters<typeof NarrowLayout>[0],
  original: ResolvedMap,
) {
  const source = structuredClone(original);
  return async (width: number, signal: AbortSignal) => {
    const candidate = await load(width, signal);
    if (candidate === undefined || signal.aborted) return;
    const map = sameContent(candidate, source);
    const panel = (candidate as ResolvedMap & { [panelDrawing]?: ShowPanel })[
      panelDrawing
    ];
    return panel ? Object.assign(map, { [panelDrawing]: panel }) : map;
  };
}
