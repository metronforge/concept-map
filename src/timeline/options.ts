import type { ResolvedMap } from "../schema.js";

export interface TimelineOptions {
  scenario?: string;
  view?: "step" | "all";
  starts?: Record<string, number>;
  end?: number;
}

export const finite = (label: string, time: number) => {
  if (!Number.isFinite(time))
    throw new RangeError(`${label} must be finite: ${time}`);
  return time;
};

export function scenarioIndex(map: ResolvedMap, id?: string) {
  const index =
    id === undefined ? 0 : map.scenarios.findIndex((s) => s.id === id);
  if (!map.scenarios[index])
    throw new Error(`Unknown scenario "${id ?? "(first)"}"`);
  return index;
}

export function readStarts(ids: string[], starts?: Record<string, number>) {
  if (!starts) return;
  for (const [id, value] of Object.entries(starts))
    if (!ids.includes(id))
      throw new Error(`Unknown step "${id}" at ${value} ms`);
  let previous = -1;
  return ids.map((id, i) => {
    if (!Object.hasOwn(starts, id))
      throw new Error(`Missing start for step "${id}"`);
    const start = finite(`Start of step "${id}"`, starts[id]);
    if (start < 0 || start <= previous)
      throw new RangeError(
        `Start of step "${id}" is ${start} ms${i ? `, after "${ids[i - 1]}" at ${previous} ms` : ""}; starts must be nonnegative and strictly increasing`,
      );
    previous = start;
    return start;
  });
}
