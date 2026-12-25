/** Keep a point inside the middle 60% of the scrollport, where possible. */
export function followOffset(
  offset: number,
  position: number,
  visible: number,
  extent: number,
): number {
  if (extent <= visible) return offset;
  const margin = visible / 5;
  const edge = Math.max(margin, Math.min(visible - margin, position));
  return Math.max(0, Math.min(extent - visible, offset + position - edge));
}

export function followDot(dot: SVGCircleElement | null) {
  const area = dot?.ownerSVGElement?.parentElement;
  if (
    !area ||
    (area.scrollWidth <= area.clientWidth &&
      area.scrollHeight <= area.clientHeight)
  )
    return;
  const view = area.ownerDocument.defaultView!;
  const events = new AbortController();
  const { signal } = events;
  let frame: number;
  const tick = () => {
    if (dot.getAttribute("visibility") === "visible") scrollToDot(area, dot);
    frame = view.requestAnimationFrame(tick);
  };
  const stop = () => {
    events.abort();
    view.cancelAnimationFrame(frame);
  };
  for (const input of ["wheel", "touchstart", "pointerdown"])
    area.addEventListener(input, stop, { signal, passive: true });
  area.addEventListener(
    "keydown",
    (event) => {
      if (
        /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End| )$/.test(event.key)
      )
        stop();
    },
    { signal },
  );
  frame = view.requestAnimationFrame(tick);
  return stop;
}

function scrollToDot(area: HTMLElement, dot: SVGCircleElement) {
  const box = area.getBoundingClientRect();
  const token = dot.getBoundingClientRect();
  const { scrollLeft, scrollTop, clientWidth, clientHeight } = area;
  const left = followOffset(
    scrollLeft,
    token.left + token.width / 2 - box.left - area.clientLeft,
    clientWidth,
    area.scrollWidth,
  );
  const top = followOffset(
    scrollTop,
    token.top + token.height / 2 - box.top - area.clientTop,
    clientHeight,
    area.scrollHeight,
  );
  if (left !== scrollLeft) area.scrollLeft = left;
  if (top !== scrollTop) area.scrollTop = top;
}
