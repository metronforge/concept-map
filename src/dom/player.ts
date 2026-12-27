import type {
  ResolvedMap,
  UiStrings,
  PlayerState,
  Action,
} from "@metronforge/concept-map";
import { initialState, reduce } from "../model/state.js";
import { derive } from "../frame.js";
import { planFlow, reducedFlow } from "../model/flow.js";
import { SvgDom } from "./svgDom.js";
import { PanelDom } from "./panelDom.js";
import { geometry, sizeLabels, type Geometry } from "./geometry.js";
import { WebAnimator, type Animator, type Playback } from "./animator.js";
import { bindings } from "./bindings.js";
import { refineDrawing } from "./refine.js";
import { NarrowLayout, probe } from "./narrowLayout.js";
import { MapView } from "./map-view.js";
import { observeDrawing } from "./resize.js";
import type { Timeline } from "@metronforge/concept-map/timeline";
import { ClockPlayer } from "./clock.js";
import { clickControl, keyControl, pressControl } from "./player-controls.js";
import { playerFlow } from "./player-flow.js";
export class MapPlayer {
  private current: PlayerState = { ...initialState };
  private readonly abort = new AbortController();
  private readonly svg: SvgDom;
  private readonly panel: PanelDom;
  private readonly geo: Geometry;
  private readonly animator: Animator;
  readonly reducedMotion: boolean;
  private playback?: Playback;
  private flowId = 0;
  #clock?: ClockPlayer;
  readonly #view: MapView;
  private destroyed = false;
  #panelLabels = false;
  #narrow?: NarrowLayout;
  constructor(
    readonly root: HTMLElement,
    private drawnMap: ResolvedMap,
    options: {
      fit?: boolean;
      reducedMotion?: boolean;
      strings?: Partial<UiStrings>;
      narrowLayout?: (
        widthEm: number,
        signal: AbortSignal,
      ) => Promise<ResolvedMap | undefined>;
    } = {},
  ) {
    if (drawnMap.format !== 3)
      throw new Error(
        `Unsupported concept map format ${drawnMap.format}; expected 3`,
      );
    const view = root.ownerDocument.defaultView!;
    this.svg = new SvgDom(root.querySelector(".map svg")!, options.fit);
    this.panel = new PanelDom(root, options.strings);
    const ports = options as { geometry?: Geometry; animator?: Animator };
    this.geo = ports.geometry ?? geometry(this.svg.svg);
    this.animator =
      ports.animator ?? new WebAnimator(this.svg.tokens, drawnMap.edges);
    this.reducedMotion =
      options.reducedMotion ??
      view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.#view = new MapView(root, this.svg, this.reducedMotion);
    this.#observe(drawnMap, view, options.narrowLayout);
  }
  #observe(
    drawnMap: ResolvedMap,
    view: Window,
    narrow?: ConstructorParameters<typeof NarrowLayout>[0],
  ) {
    bindings.set(this, new Set());
    const { signal } = this.abort;
    this.root.addEventListener(
      "click",
      (event) => {
        if (
          !(event.target instanceof Element) ||
          this.panel.togglePrevious(event.target)
        )
          return;
        const action = clickControl(this, event.target, event);
        if (action === "replay") this.#replay(true);
        else if (action) this.readerAction(action);
      },
      { signal },
    );
    this.root.addEventListener("keydown", this.key, { signal });
    this.listen(view);
    const fit = () => this.#fit(drawnMap);
    if (narrow)
      this.#narrow = NarrowLayout.forMap(
        drawnMap,
        narrow,
        signal,
        fit,
        this.root,
      );
    this.render();
    observeDrawing(this.svg.svg, signal, fit, () => this.#view.settled);
  }
  #switchedAt?: number;
  #fit(map: ResolvedMap) {
    if (this.destroyed) return;
    this.#view.natural(() => this.#refine(map));
    this.#view.show(this.map, this.current);
    this.#clock?.redraw();
  }
  #refine(map: ResolvedMap) {
    const svg = this.svg.svg;
    const narrow = this.#narrow;
    if (narrow) svg.removeAttribute("font-size");
    const result = refineDrawing(
      this.root,
      map,
      this.geo,
      this.svg,
      this.current,
      this.#switchedAt,
      narrow && ((width, cached) => probe(svg, narrow, width, cached)),
    );
    if (result.choice.presentation === "wide" && !result.choice.keepPending)
      narrow?.cancelPending();
    const panel = result.choice.presentation === "panel";
    if (narrow && panel && svg.hasAttribute("font-size")) {
      if (narrow.panel) result.map = narrow.panel(this.svg, this.current);
      else svg.removeAttribute("font-size");
      sizeLabels(this.root, result.map, this.geo);
    }
    this.drawnMap = result.map;
    if (this.animator instanceof WebAnimator)
      this.animator.retarget(this.map, this.current.scenario);
    this.#switchedAt = result.choice.switchedAt;
    if (this.#panelLabels !== panel) {
      this.#panelLabels = panel;
      const frame = derive(this.map, this.current, { labelsInPanel: panel });
      this.panel.refreshLabels(frame);
    }
  }
  private listen(view: Window) {
    view.addEventListener(
      "pagehide",
      () => {
        const before = this.current;
        this.#clock?.reset();
        this.stopFlow();
        this.current = { ...this.current, scenario: 0, step: 0 };
        this.emitChange(before);
      },
      { signal: this.abort.signal },
    );
    view.addEventListener(
      "pageshow",
      (event) => {
        if (event.persisted) this.dispatch({ type: "reset" });
      },
      { signal: this.abort.signal },
    );
  }
  get map(): ResolvedMap {
    return this.drawnMap;
  }
  get state(): PlayerState {
    return { ...this.current };
  }
  dispatch(action: Action) {
    this.#dispatch(action, false);
  }
  private readerAction(action: Action) {
    this.#dispatch(action, true);
  }
  #dispatch(action: Action, reader: boolean) {
    if (this.destroyed) return;
    const before = this.current;
    const current = reduce(this.map, before, action);
    const interrupted = reader && this.#clock?.following;
    this.#clock?.reset();
    if (action.type === "mode" && current.mode === before.mode) return;
    this.current = current;
    this.render();
    const generation = this.flowId;
    this.emitChange(before, interrupted);
    // Listeners may destroy the player or supersede this dispatch.
    if (
      !this.destroyed &&
      generation === this.flowId &&
      this.current.mode === "all"
    )
      this.startFlow();
  }
  private highlight(nodes: string[], on: boolean) {
    if (!this.destroyed) this.svg.highlight(nodes, on);
  }
  replay() {
    this.#replay(false);
  }
  #replay(reader: boolean) {
    const interrupted = reader && this.#clock?.following;
    this.#clock?.reset();
    if (this.destroyed || this.current.mode !== "all") return;
    this.stopFlow();
    const generation = this.flowId;
    if (interrupted) this.emitChange(this.current, true);
    if (!this.destroyed && generation === this.flowId) this.startFlow();
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.#clock?.reset();
    this.stopFlow();
    this.abort.abort();
    for (const cleanup of bindings.get(this) ?? []) cleanup();
    bindings.delete(this);
  }
  private emitChange(before: PlayerState, interrupted = false) {
    if (
      interrupted ||
      before.scenario !== this.current.scenario ||
      before.step !== this.current.step ||
      before.mode !== this.current.mode
    )
      this.root.dispatchEvent(
        new CustomEvent("mapchange", { detail: this.state, bubbles: true }),
      );
  }
  private readonly key = (event: KeyboardEvent) => {
    const action = keyControl(this.current.mode, event);
    if (action) this.readerAction(action);
  };
  /** @experimental Draw the moment at a time in milliseconds. */
  show(line: Timeline, time: number): void {
    if (!this.destroyed) this.#clockPlayer().show(line, time);
  }
  /** @experimental Read milliseconds from the host once per animation frame. */
  follow(
    line: Timeline,
    clock: () => number,
  ): { stop(): void; readonly active: boolean } {
    return this.destroyed
      ? { stop() {}, active: false }
      : this.#clockPlayer().follow(line, clock);
  }
  #clockPlayer() {
    return (this.#clock ??= new ClockPlayer({
      svg: this.svg,
      panel: this.panel,
      reduced: this.reducedMotion,
      map: () => this.map,
      prepare: () => this.stopFlow(),
      frame: (state) => {
        const before = this.current;
        this.current = state;
        this.#paint(state.mode === "step");
        return () => this.emitChange(before);
      },
    }));
  }
  private render() {
    this.stopFlow();
    this.#paint();
  }
  #paint(announce = true) {
    const frame = derive(this.map, this.current, {
      labelsInPanel: this.#panelLabels,
      textSize: this.svg.textSize,
    });
    this.svg.applyFrame(frame);
    this.panel.applyFrame(this.map, frame, announce);
    this.#view.natural(() => sizeLabels(this.root, this.map, this.geo));
    this.#view.show(this.map, this.current);
    pressControl(
      this.root,
      "scenario",
      this.map.scenarios[this.current.scenario].id,
    );
    pressControl(this.root, "mode", this.current.mode);
  }
  private stopFlow() {
    this.flowId++;
    this.playback?.stop();
    this.playback = undefined;
    this.svg.clearFlow();
  }
  private startFlow() {
    const scenario = this.current.scenario,
      story = this.map.scenarios[scenario];
    this.panel.setLog([], story);
    if (!story.flow?.length) return;
    this.svg.clearFlow();
    if (this.reducedMotion) {
      const flow = reducedFlow(this.map, scenario);
      this.svg.applyReduced(flow);
      this.panel.setLog(flow.log, story, story.flow.length);
      this.panel.markStep(flow.lastStep);
      return;
    }
    const generation = ++this.flowId,
      active = () => !this.destroyed && generation === this.flowId;
    this.svg.tokenFailure(false);
    const plan = planFlow(this.map, scenario, {
      length: (id) => this.geo.pathLength(id),
    });
    this.playback = playerFlow({
      root: this.root,
      animator: this.animator,
      plan,
      story,
      active,
      svg: this.svg,
      panel: this.panel,
      stop: () => this.stopFlow(),
      done: () => {
        this.playback = undefined;
      },
    });
  }
}
