import { cell, changes } from "../render/variables.js";
import { variableRows } from "../model/variables.js";
import { renderPanelLabels } from "../render/panel-labels.js";
import type { ResolvedMap } from "../schema.js";
import type { Frame, LogLine } from "../model/frame.js";
import {
  renderPanelParts,
  statusText,
  defaultStrings,
  type UiStrings,
} from "../render/panel.js";
export class PanelDom {
  readonly head: HTMLElement;
  readonly more: HTMLElement;
  readonly status: HTMLElement | null;
  constructor(
    readonly root: HTMLElement,
    readonly strings: Partial<UiStrings> = {},
  ) {
    this.head = root.querySelector('[data-role="panel"]')!;
    this.more = root.querySelector('[data-role="more"]')!;
    this.status = root.querySelector("[data-map-status]");
  }
  applyFrame(map: ResolvedMap, frame: Frame, announce = true) {
    const focused = this.root.ownerDocument.activeElement;
    const owned = focused instanceof HTMLElement && this.root.contains(focused);
    const role = owned ? focused.dataset.role : undefined;
    const segment = owned ? focused.dataset.seg : undefined;
    const parts = renderPanelParts(map, frame, this.strings);
    this.head.innerHTML = parts.head;
    this.more.innerHTML = parts.more;
    // The server renders the initial text, so the first frame changes nothing
    // and the page load stays silent.
    const status = statusText(frame);
    if (announce && this.status && this.status.textContent !== status)
      this.status.textContent = status;
    if (focused instanceof HTMLElement && !focused.isConnected) {
      const replacement = role
        ? this.root.querySelector<HTMLElement>(`[data-role="${role}"]`)
        : segment
          ? this.root.querySelector<HTMLElement>(`[data-seg="${segment}"]`)
          : this.root;
      const target =
        replacement && !replacement.matches(":disabled")
          ? replacement
          : (this.root.querySelector<HTMLElement>('[aria-current="step"]') ??
            this.root);
      target.focus({ preventScroll: true });
    }
  }
  /** Update only label rows, preserving controls, focus and running playback. */
  refreshLabels(frame: Frame) {
    this.root.querySelectorAll(".arrow-labels").forEach((row) => row.remove());
    const labels = frame.panel.arrowLabels;
    if (frame.panel.kind === "all") {
      this.more
        .querySelectorAll<HTMLElement>("[data-li]")
        .forEach((row) =>
          row.insertAdjacentHTML(
            "beforeend",
            renderPanelLabels(labels, Number(row.dataset.li) + 1),
          ),
        );
    } else {
      this.head
        .querySelector("p")!
        .insertAdjacentHTML("afterend", renderPanelLabels(labels));
    }
  }
  togglePrevious(target: Element, beforeToggle?: () => void) {
    const button = target.closest(".state button");
    if (!button || !this.head.contains(button)) return false;
    beforeToggle?.();
    const previous = button.nextElementSibling as HTMLElement;
    previous.hidden = !previous.hidden;
    button.setAttribute("aria-expanded", String(!previous.hidden));
    return true;
  }
  markStep(index: number) {
    this.more
      .querySelectorAll<HTMLElement>("[data-li]")
      .forEach((e) =>
        e.classList.toggle("now", Number(e.dataset.li) === index),
      );
  }
  setLog(
    lines: LogLine[],
    story?: ResolvedMap["scenarios"][number],
    to = 0,
    announce = true,
  ) {
    if (story?.variables?.length) {
      const rows = variableRows(story, { from: to ? to - 1 : 0, to });
      const ui = { ...defaultStrings, ...this.strings };
      this.head
        .querySelectorAll<HTMLTableRowElement>("[data-variable]")
        .forEach((tr, i) => {
          tr.classList.toggle("changed", rows[i].changed);
          tr.cells[1].innerHTML = cell(rows[i], ui);
        });
      const delta = changes(rows);
      if (announce && this.status && delta) this.status.textContent = delta;
    }
    const log = this.root.querySelector<HTMLElement>('[data-role="flowlog"]');
    if (!log) return;
    const doc = this.root.ownerDocument,
      title = doc.createElement("h3");
    title.textContent = this.strings.callLog ?? defaultStrings.callLog;
    log.replaceChildren(
      title,
      ...lines.map((l) => {
        const div = doc.createElement("div");
        div.className = `line ${l.kind}`;
        div.textContent = l.text;
        return div;
      }),
    );
    log.scrollTop = log.scrollHeight;
  }
}
