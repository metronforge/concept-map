import { mount } from "../dom/mount.js";
import { lineJumpsEnabled } from "../dom/line-jumps.js";
import type { MapPlayer } from "@metronforge/concept-map/dom";
import {
  readInput,
  resolveInput,
  type MapInput,
  type MapLayout,
  type MapNarrowLayout,
} from "./input.js";

/** A light-DOM player. Import the element entry point to register it. */
export class ConceptMapElement extends HTMLElement {
  private static readonly observedAttributes = [
    "src",
    "layout",
    "line-jumps",
    "fit",
  ];
  private assigned?: MapInput;
  private inline?: unknown;
  private resolver?: MapLayout;
  private narrowResolver?: MapNarrowLayout;
  private active?: MapPlayer;
  private request?: AbortController;
  private readonly observer = new MutationObserver((records) => {
    if (
      records.some((record) => {
        const target =
          record.target instanceof Text
            ? record.target.parentElement
            : record.target;
        return (
          (target instanceof HTMLScriptElement &&
            target.parentElement === this) ||
          (target === this &&
            [...record.addedNodes, ...record.removedNodes].some(
              (node) => node instanceof HTMLScriptElement,
            ))
        );
      })
    )
      this.reload();
  });
  /** Settles after the latest input has loaded and mounted; rejects on invalid input. */
  ready: Promise<MapPlayer | undefined> = Promise.resolve(undefined);

  get map(): MapInput | undefined {
    return this.assigned;
  }
  set map(value: MapInput | undefined) {
    this.assigned = value;
    this.reload();
  }
  get layout(): MapLayout | undefined {
    return this.resolver;
  }
  set layout(value: MapLayout | undefined) {
    this.resolver = value;
    this.reload();
  }
  /** Optional width callback for source maps laid out by this.layout. */
  get narrowLayout(): MapNarrowLayout | undefined {
    return this.narrowResolver;
  }
  set narrowLayout(value: MapNarrowLayout | undefined) {
    this.narrowResolver = value;
    this.reload();
  }
  get player(): MapPlayer | undefined {
    return this.active;
  }

  private connectedCallback() {
    for (const key of ["map", "layout", "narrowLayout"] as const) {
      if (!Object.prototype.hasOwnProperty.call(this, key)) continue;
      const value = this[key];
      delete (this as Partial<ConceptMapElement>)[key];
      Reflect.set(this, key, value);
    }
    this.observe();
    this.reload();
  }
  private disconnectedCallback() {
    this.observer.disconnect();
    this.request?.abort();
    this.active?.destroy();
    this.active = undefined;
    this.removeAttribute("aria-busy");
  }
  private attributeChangedCallback() {
    this.reload();
  }

  private observe() {
    this.observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
  private reload() {
    if (!this.isConnected) return;
    this.request?.abort();
    const request = (this.request = new AbortController());
    this.active?.destroy();
    this.active = undefined;
    this.setAttribute("aria-busy", "true");
    this.ready = Promise.resolve().then(() => this.load(request.signal));
    // Consumers can await ready or listen to maperror, without unhandled rejections.
    void this.ready.catch(() => {});
  }
  private async load(signal: AbortSignal): Promise<MapPlayer | undefined> {
    try {
      if (signal.aborted) return;
      const input = await readInput(this, this.assigned, signal, this.inline);
      if (input === undefined || signal.aborted) return;
      if (this.assigned === undefined && !this.hasAttribute("src"))
        this.inline = input;
      const resolved = await resolveInput(
        input,
        this.resolver,
        this.getAttribute("layout"),
        signal,
        this.narrowResolver,
      );
      if (signal.aborted || !this.isConnected) return;
      this.observer.disconnect();
      this.active = mount(this, resolved.map, {
        ...resolved,
        fit: this.hasAttribute("fit"),
        lineJumps: lineJumpsEnabled(this, "line-jumps"),
      });
      if (!signal.aborted && this.isConnected) this.observe();
      this.dispatchEvent(
        new CustomEvent("mapready", { detail: this.active, bubbles: true }),
      );
      return this.active;
    } catch (error) {
      if (signal.aborted) return;
      if (this.isConnected) this.observe();
      this.dispatchEvent(
        new CustomEvent("maperror", { detail: error, bubbles: true }),
      );
      throw error;
    } finally {
      if (!signal.aborted) this.removeAttribute("aria-busy");
    }
  }
}
