import { connectConcepts } from "./concepts.js";
import { canHydrate } from "../render/hydration.js";
import type { ResolvedMap } from "../schema.js";
import { renderCheckedFigure, type FigureOptions } from "../render/figure.js";
import { checkResolvedMap } from "../schema/light.js";
import { MapPlayer } from "./player.js";

export type MountOptions = FigureOptions &
  ConstructorParameters<typeof MapPlayer>[2];
const mounted = new WeakMap<HTMLElement, MapPlayer>();

function matchesFigure(
  root: HTMLElement,
  map: ResolvedMap,
  options: FigureOptions,
) {
  const data = root.querySelector(":scope > script[data-map-data]");
  return canHydrate(
    data?.textContent ?? undefined,
    map,
    root.id,
    options.id,
    data?.getAttribute("data-map-strings") ?? undefined,
    options.strings,
  );
}

/** Populate a host or hydrate its existing figure. Repeated mounts replace bindings. */
export function mount(
  element: HTMLElement,
  map: ResolvedMap,
  options: MountOptions = {},
): MapPlayer {
  checkResolvedMap(map);
  return mountChecked(element, map, options);
}

export function mountChecked(
  element: HTMLElement,
  map: ResolvedMap,
  options: MountOptions,
): MapPlayer {
  const markup = renderCheckedFigure(map, options);
  const existing = element.matches('figure[data-figure="map"]')
    ? element
    : element.querySelector<HTMLElement>(':scope > figure[data-figure="map"]');
  mounted.get(element)?.destroy();
  if (existing) mounted.get(existing)?.destroy();
  let root = existing;
  if (!root || !matchesFigure(root, map, options)) {
    if (existing === element) {
      const template = element.ownerDocument.createElement("template");
      template.innerHTML = markup;
      const figure = template.content.firstElementChild!;
      element.removeAttribute("id");
      for (const attr of [...figure.attributes])
        element.setAttribute(attr.name, attr.value);
      element.innerHTML = figure.innerHTML;
      root = element;
    } else {
      element.innerHTML = markup;
      root = element.firstElementChild as HTMLElement;
    }
  }
  const player = new MapPlayer(root, map, options);
  connectConcepts(
    player,
    root.querySelector<HTMLElement>("[data-map-concepts]") ?? root,
  );
  mounted.set(element, player);
  mounted.set(root, player);
  return player;
}
