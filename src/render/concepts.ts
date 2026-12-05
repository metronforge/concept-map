import type { ResolvedMap } from "../schema.js";
import { escapeHtml as esc, renderInline } from "./inline.js";
import { link } from "./url.js";
export function renderConcepts(map: ResolvedMap): string {
  return `<div class="concepts">${map.concepts
    .map(
      (g) =>
        `<section class="cgroup" style="--cmap-local-color:var(--cmap-layer-${esc(g.layer)},var(--cmap-layer))"><h3><span class="dot" aria-hidden="true"></span>${esc(g.label)}</h3><ul>${g.items
          .map((c) => {
            const scenario = map.scenarios.find(
              (s) =>
                s.id ===
                (c.step.scenario ?? map.conceptScenario ?? map.scenarios[0].id),
            )!;
            const index = scenario.steps.findIndex((s) => s.id === c.step.step);
            return `<li data-nodes="${esc(c.nodes.join(" "))}"><span class="term">${esc(map.definitions[c.definition].term)}</span><span class="def">${renderInline(c.short)}</span><span class="meta">${c.source ? link(c.source.url, "Source ↗", ` title="${esc(c.source.label)}"`) : ""}<button type="button" data-step="${index}"${c.step.scenario ? ` data-concept-scenario="${esc(c.step.scenario)}"` : ""}>Step ${index + 1}</button></span></li>`;
          })
          .join("")}</ul></section>`,
    )
    .join("")}</div>`;
}
export function renderDeeper(map: ResolvedMap): string {
  return `<ul class="deeper">${map.deeper.map((d) => `<li>${link(d.href, esc(d.title))}<span>${renderInline(d.why)}</span></li>`).join("")}</ul>`;
}
