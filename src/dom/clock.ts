import type { ResolvedMap } from "../schema.js";
import type { Moment, Timeline } from "../model/moment.js";
import type { SvgDom } from "./svgDom.js";
import type { PanelDom } from "./panelDom.js";
import { paintMoment, panelMoment, sameState } from "./clock-moment.js";

interface Surface {
  svg: SvgDom;
  panel: PanelDom;
  reduced: boolean;
  map(): ResolvedMap;
  prepare(): void;
  frame(state: Moment["state"]): () => void;
}

/** Owns the subscription. A stopped subscription leaves its picture visible. */
export class ClockPlayer {
  private current?: { line: Timeline; moment: Moment };
  private run?: { stop(): void; readonly active: boolean };
  private prepared = false;

  constructor(private readonly surface: Surface) {}

  get following() {
    return this.run?.active ?? false;
  }

  stop() {
    this.run?.stop();
  }

  reset() {
    this.stop();
    this.current = undefined;
    this.prepared = false;
  }

  show(line: Timeline, time: number) {
    this.stop();
    this.draw(line, time);
  }

  follow(line: Timeline, clock: () => number) {
    this.stop();
    line.at(0, this.surface.map());
    if (!this.current) this.prepare();
    const root = this.surface.panel.root;
    const window = root.ownerDocument.defaultView!;
    let frame = 0;
    let active = true;
    const run = {
      get active() {
        return active;
      },
      stop: () => {
        active = false;
        window.cancelAnimationFrame(frame);
        if (this.run === run) this.run = undefined;
      },
    };
    const tick = () => {
      try {
        const time = clock();
        if (active) this.draw(line, time);
      } catch (detail) {
        if (!active) return;
        run.stop();
        root.dispatchEvent(
          new CustomEvent("maperror", { detail, bubbles: true }),
        );
      }
      if (active) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return (this.run = run);
  }

  redraw() {
    if (this.current)
      this.draw(this.current.line, this.current.moment.time, true);
  }

  private draw(line: Timeline, time: number, resized = false) {
    const { surface } = this;
    const map = surface.map();
    const previous = this.current;
    if (!resized && previous?.line === line && time === previous.moment.time)
      return;
    const read = line.at(time, map);
    if (
      !resized &&
      previous?.line === line &&
      read.time === previous.moment.time
    )
      return;
    const moment = surface.reduced ? { ...read, dot: undefined } : read;
    if (!previous) this.prepare();
    const before = previous?.moment;
    const changed = !sameState(moment.state, before?.state);
    const notify = changed ? surface.frame(moment.state) : undefined;
    this.current = { line, moment };
    paintMoment(surface.svg, moment, before);
    panelMoment(surface.panel, map, moment, before);
    notify?.();
  }

  private prepare() {
    if (this.prepared) return;
    this.prepared = true;
    this.surface.prepare();
  }
}
