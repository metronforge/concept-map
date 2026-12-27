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
  // Cancel any smooth scroll that followStep started before playback.
  area.scrollLeft = area.scrollLeft;
  let left = area.scrollLeft;
  let top = area.scrollTop;
  let touched = false;
  let frame: number;
  const tick = () => {
    const { scrollLeft, scrollTop } = area;
    if (
      touched &&
      (Math.abs(scrollLeft - left) > 1 || Math.abs(scrollTop - top) > 1)
    )
      return stop();
    if (dot.getAttribute("visibility") === "visible")
      scrollToDot(area, dot, scrollLeft, scrollTop);
    left = area.scrollLeft;
    top = area.scrollTop;
    frame = view.requestAnimationFrame(tick);
  };
  const stop = () => {
    events.abort();
    view.cancelAnimationFrame(frame);
  };
  watchInput(area, events.signal, () => {
    touched = true;
  });
  frame = view.requestAnimationFrame(tick);
  return stop;
}

function watchInput(area: HTMLElement, signal: AbortSignal, touch: () => void) {
  for (const input of ["wheel", "touchstart", "pointerdown"])
    area.addEventListener(input, touch, { signal, passive: true });
  area.addEventListener(
    "keydown",
    (event) => {
      if (
        /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End| )$/.test(event.key)
      )
        touch();
    },
    { signal },
  );
}

function scrollToDot(
  area: HTMLElement,
  dot: SVGCircleElement,
  scrollLeft: number,
  scrollTop: number,
) {
  const box = area.getBoundingClientRect();
  const token = dot.getBoundingClientRect();
  const { clientWidth, clientHeight } = area;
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

/** Reuse the scroll policy when the host is already supplying animation frames. */
export function trackDot(dot: SVGCircleElement) {
  const area = dot.ownerSVGElement!.parentElement!;
  const events = new AbortController();
  let left = area.scrollLeft;
  let top = area.scrollTop;
  let touched = false;
  watchInput(area, events.signal, () => {
    touched = true;
  });
  return {
    stop: () => events.abort(),
    update() {
      const { scrollLeft, scrollTop } = area;
      if (
        touched &&
        (Math.abs(scrollLeft - left) > 1 || Math.abs(scrollTop - top) > 1)
      ) {
        events.abort();
      }
      if (events.signal.aborted) return;
      if (dot.getAttribute("visibility") === "visible")
        scrollToDot(area, dot, scrollLeft, scrollTop);
      left = area.scrollLeft;
      top = area.scrollTop;
    },
  };
}
