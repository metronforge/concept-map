import type { PlayerState, ResolvedMap } from "@metronforge/concept-map";
import {
  boundsOf,
  viewOffset,
  viewScale,
  type Region,
  type Size,
} from "../model/view.js";
import { viewport } from "../schema/viewport.js";
import type { SvgDom } from "./svgDom.js";
import { drawnSize, frameSize, outerWidth, pixels } from "./view-size.js";

/** Space around the parts of a step, in map units. */
const MARGIN = 24;

interface Placed {
  key: string;
  scale: number;
  /** The exact outer width, for changes of less than a pixel. */
  area: number;
  limit: number;
  drawing: Size;
}

/** Scales and scrolls a drawing that is larger than its frame. The browser
 * owns the scrolling, so a reader can always look around by hand. The scale is
 * the `width` attribute, so the CSS of a host still wins. */
export class MapView {
  private placed?: Placed;
  /** The attribute that this view has set, and the one it replaced. */
  private width?: { own: string; natural: string };

  constructor(
    private readonly root: HTMLElement,
    private readonly drawing: SvgDom,
    private readonly reduced: boolean,
  ) {}

  /** Run measurements at natural size, whatever the reader sees. */
  natural<T>(measure: () => T): T {
    const { svg } = this.drawing;
    const { width } = this;
    if (!width) return measure();
    svg.setAttribute("width", width.natural);
    try {
      return measure();
    } finally {
      width.natural = svg.getAttribute("width")!;
      svg.setAttribute("width", width.own);
    }
  }

  /** Whether a change of size only repeats what this view has applied. */
  get settled() {
    const { placed } = this;
    if (!placed || !this.width) return false;
    const area = this.drawing.svg.parentElement!;
    return (
      placed.area === outerWidth(area) && placed.limit === frameSize(area).limit
    );
  }

  show(map: ResolvedMap, state: PlayerState) {
    const { svg } = this.drawing;
    const before = this.placed;
    this.placed = undefined;
    if (this.root.hasAttribute("data-map-fit")) return;
    const drawing = this.natural(() => drawnSize(svg));
    if (!drawing) return;
    const area = svg.parentElement!;
    const { width, limit } = frameSize(area);
    const key = `${state.mode} ${state.scenario} ${state.step}`;
    const frame = { width, height: limit };
    // The layout already accepts one pixel of overflow.
    const fits = drawing.width <= width + 1 && drawing.height <= limit + 1;
    const steps =
      fits || state.mode === "all"
        ? undefined
        : stepParts(map, state.scenario, this.drawing, drawing);
    const regions = steps?.flatMap((step) => step?.region ?? []);
    const scale = fits ? 1 : viewScale(drawing, frame, regions);
    const parts = steps?.[state.step];
    this.placed = { key, scale, area: outerWidth(area), limit, drawing };
    if (before && same(before, this.placed)) return;
    this.resize(area, drawing, scale, before?.scale ?? 1, parts?.node);
    const smooth = !!before && before.key !== key && !this.reduced;
    // A host can set the width in CSS, so read the size that is drawn.
    const drawn = parts && drawnSize(svg);
    if (drawn)
      scroll(area, parts, drawn.width / drawing.width, drawing, smooth);
  }

  /** Change the size and keep the node where it is on the screen. */
  private resize(
    area: HTMLElement,
    drawing: Size,
    scale: number,
    before: number,
    node?: Region,
  ) {
    const { svg } = this.drawing;
    const left = node && node.x * before - area.scrollLeft;
    const top = node && node.y * before - area.scrollTop;
    const natural = this.width?.natural ?? svg.getAttribute("width")!;
    const own = scale === 1 ? natural : String(drawing.width * scale);
    this.width = scale === 1 ? undefined : { own, natural };
    if (svg.getAttribute("width") !== own) svg.setAttribute("width", own);
    if (!node || scale === before) return;
    area.scrollLeft = node.x * scale - left!;
    area.scrollTop = node.y * scale - top!;
  }
}

function same(a: Placed, b: Placed) {
  return (
    a.key === b.key &&
    a.scale === b.scale &&
    a.area === b.area &&
    a.limit === b.limit &&
    a.drawing.width === b.drawing.width &&
    a.drawing.height === b.drawing.height
  );
}

/** The boxes of the current parts of each step, in pixels of the natural
 * drawing. */
function stepParts(
  map: ResolvedMap,
  scenario: number,
  { nodes, edges, labels }: SvgDom,
  size: Size,
) {
  const [left, top, units] = viewport(map.viewBox);
  const factor = size.width / units;
  const box = (element?: SVGGraphicsElement): Region[] => {
    if (!element) return [];
    const { x, y, width, height } = element.getBBox();
    return [
      {
        x: (x - left) * factor,
        y: (y - top) * factor,
        width: width * factor,
        height: height * factor,
      },
    ];
  };
  return map.scenarios[scenario].steps.map((step) => {
    const parts = [
      ...step.current.flatMap((id) => box(nodes[id])),
      ...step.edges.flatMap((id) => [...box(edges[id]), ...box(labels[id])]),
    ];
    const region = boundsOf(parts, MARGIN * factor, size);
    return region && { region, node: parts[0] };
  });
}

function scroll(
  area: HTMLElement,
  { region, node }: { region: Region; node: Region },
  scale: number,
  drawing: Size,
  smooth: boolean,
) {
  const css = area.ownerDocument.defaultView!.getComputedStyle(area);
  const axis = (start: number, size: number) => ({
    start: start * scale,
    size: size * scale,
  });
  const left = viewOffset(
    axis(region.x, region.width),
    axis(node.x, node.width),
    area.scrollLeft,
    area.clientWidth - pixels(css.paddingLeft, css.paddingRight),
    drawing.width * scale,
  );
  const top = viewOffset(
    axis(region.y, region.height),
    axis(node.y, node.height),
    area.scrollTop,
    area.clientHeight - pixels(css.paddingTop, css.paddingBottom),
    drawing.height * scale,
  );
  // Also stops a smooth scroll to the previous step.
  area.scrollTo({ left, top, behavior: smooth ? "smooth" : "instant" });
}
