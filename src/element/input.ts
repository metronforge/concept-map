import { layoutLevel } from "../schema/level.js";
import { selectMapInput } from "../model/input.js";
import {
  SourceMapSchema,
  type ResolvedMap,
  type SourceMap,
} from "../schema.js";
import { acceptResolvedMap } from "../schema/accept.js";

export type MapInput = ResolvedMap | SourceMap;
/** A host-supplied layout function takes priority over the layout attribute. */
export type MapLayout = (map: SourceMap) => Promise<ResolvedMap>;

export async function readInput(
  element: HTMLElement,
  assigned: MapInput | undefined,
  signal: AbortSignal,
  inline?: unknown,
): Promise<unknown> {
  const selected = selectMapInput({
    assigned,
    src: element.getAttribute("src"),
    direct: scriptText(element, ':scope > script[type="application/json"]'),
    inline,
    server: scriptText(element, ":scope > figure > script[data-map-data]"),
  });
  if (!selected) return undefined;
  if (selected.kind === "value") return selected.value;
  if (selected.kind === "json") return JSON.parse(selected.text);
  const response = await fetch(new URL(selected.url, element.baseURI), {
    signal,
  });
  if (!response.ok)
    throw new Error(`Unable to load concept map: HTTP ${response.status}`);
  return readJson(response);
}

export async function resolveInput(
  input: unknown,
  layout?: MapLayout,
  engine: string | null = null,
  signal?: AbortSignal,
): Promise<{
  map: ResolvedMap;
  narrowLayout?: (
    widthEm: number,
    signal?: AbortSignal,
  ) => Promise<ResolvedMap | undefined>;
}> {
  if (layoutLevel(input) === "resolved")
    return { map: acceptResolvedMap(input) };
  const source = SourceMapSchema.parse(input);
  if (!layout && engine !== null) {
    const { layoutWithEngine, panelLayout } = await import("./layout.js");
    const map = acceptResolvedMap(
      await layoutWithEngine(source, engine, undefined, signal),
    );
    return {
      map,
      narrowLayout: async (widthEm, request) =>
        (await layoutWithEngine(source, engine, widthEm, request)) ??
        panelLayout(source, engine, widthEm, map, request),
    };
  }
  if (!layout)
    throw new Error(
      "Source map needs layout: assign element.layout or provide a resolved map",
    );
  const result = await layout(structuredClone(source));
  return { map: acceptResolvedMap(result, source) };
}

function scriptText(
  element: HTMLElement,
  selector: string,
): string | undefined {
  const script = element.querySelector(selector);
  return script ? (script.textContent ?? "") : undefined;
}

async function readJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("$: missing response body");
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(text + decoder.decode());
    bytes += value.byteLength;
    if (bytes > 2_000_000) {
      void reader.cancel().catch(() => {});
      throw new Error("$: fetched JSON exceeds 2 MB");
    }
    text += decoder.decode(value, { stream: true });
  }
}
