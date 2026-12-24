import { viewport } from "../schema/viewport.js";
import type { ResolvedMap } from "../schema.js";
import { checkLabels } from "../layout/stages/label-check.js";
import {
  chooseLabelPresentation,
  chooseResponsive,
} from "../layout/stages/presentation.js";
import { checkHard } from "../layout/stages/hard-check.js";
import { refine, nodeTextBounds, labelSize } from "../layout/stages/refine.js";
import { readyNodeTextMeasurer } from "./nodeTextMeasurer.js";
import { domMeasurer } from "./measureLabel.js";
import { sizeLabels, type Geometry } from "./geometry.js";
import { derive } from "../model/frame.js";
import type { PlayerState } from "../model/state.js";
import type { SvgDom } from "./svgDom.js";

type Candidate =
  | ResolvedMap
  | ((width: number, cachedOnly: boolean) => ResolvedMap | "panel" | undefined);

/** Fit the wide drawing, or compare it with a supplied layout of the same map.
 * Callers supply narrow geometry only for automatically laid-out maps. */
export function refineDrawing(
  root: HTMLElement,
  map: ResolvedMap,
  geo: Geometry,
  svg: SvgDom,
  state: PlayerState,
  switchedAt?: number,
  narrow?: Candidate,
) {
  const wide = fitDrawing(root, map, geo, svg);
  const size = containerSize(root, svg.svg, wide, !!narrow);
  const result = narrow
    ? fitCandidates(root, wide, narrow, geo, svg, size, switchedAt)
    : {
        map: wide,
        choice: chooseLabelPresentation(
          wide,
          checkLabels(map, wide, measurements(root, svg)),
          size?.width ?? 0,
          switchedAt,
        ),
      };
  // A hidden container has no useful width and must not start a resize cycle.
  if (!size) result.choice.switchedAt = switchedAt;
  svg.applyFrame(
    derive(result.map, state, {
      textSize: svg.textSize,
      labelsInPanel: result.choice.presentation === "panel",
    }),
  );
  return result;
}

function measurements(root: HTMLElement, svg: SvgDom) {
  const textSize = svg.textSize;
  return { textSize, measureLabel: domMeasurer(root, textSize) };
}

function fitDrawing(
  root: HTMLElement,
  map: ResolvedMap,
  geo: Geometry,
  svg: SvgDom,
): ResolvedMap {
  svg.applyGeometry(map);
  sizeLabels(root, map, geo, true);
  const measure = readyNodeTextMeasurer(root, map);
  const labels = { ...domMeasurer(root), [labelSize]: svg.textSize };
  const result = refine(
    map,
    labels,
    measure ? nodeTextBounds(map, measure) : undefined,
  );
  svg.applyGeometry(result);
  sizeLabels(root, result, geo);
  return result;
}

function fitCandidates(
  root: HTMLElement,
  wide: ResolvedMap,
  narrow: Candidate,
  geo: Geometry,
  svg: SvgDom,
  size: ReturnType<typeof containerSize>,
  switchedAt?: number,
) {
  let map = wide;
  const original = measurements(root, svg);
  const choice = chooseResponsive(
    checkHard(wide, wide, original),
    size?.excess ?? 0,
    size?.width ?? 0,
    switchedAt,
    (cachedOnly) => {
      const candidate =
        typeof narrow === "function"
          ? size && narrow(size.width, cachedOnly)
          : narrow;
      if (!candidate || candidate === "panel") return candidate;
      map = fitDrawing(root, candidate, geo, svg);
      return checkHard(wide, map, measurements(root, svg));
    },
  );
  // A rejected probe must leave neither its geometry nor its text scale.
  if (choice.presentation !== "narrow" && map !== wide) {
    map = wide;
    svg.svg.removeAttribute("font-size");
    svg.applyGeometry(map, original.textSize);
    sizeLabels(root, map, geo);
  }
  return { map, choice };
}

/** Container content width in em of arrow text at the drawing's actual scale. */
function containerSize(
  root: HTMLElement,
  svg: SVGSVGElement,
  map: ResolvedMap,
  automatic: boolean,
) {
  const label = svg.querySelector<SVGTextElement>(".etext");
  if ((!label && !automatic) || !svg.clientWidth) return undefined;
  const view = root.ownerDocument.defaultView!;
  const container = svg.parentElement!;
  const css = view.getComputedStyle(container);
  const width =
    container.clientWidth -
    parseFloat(css.paddingLeft) -
    parseFloat(css.paddingRight);
  // Test the natural width before CSS caps it. A narrow layout still uses page em.
  if (automatic && root.hasAttribute("data-map-fit")) {
    const em = parseFloat(view.getComputedStyle(root).fontSize);
    return width > 0 && em > 0
      ? { width: width / em, excess: svg.width.baseVal.value - width }
      : undefined;
  }
  const em = label
    ? (parseFloat(view.getComputedStyle(label).fontSize) * svg.clientWidth) /
      viewport(map.viewBox)[2]
    : parseFloat(view.getComputedStyle(root).fontSize);
  return width > 0 && em > 0
    ? { width: width / em, excess: svg.getBoundingClientRect().width - width }
    : undefined;
}
