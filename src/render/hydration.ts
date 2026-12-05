import { mapData } from "./data.js";

/** Reuse a figure only when its embedded data and id match the request. */
export function canHydrate(
  data: string | undefined,
  map: unknown,
  existingId?: string,
  requestedId?: string,
): boolean {
  if (data === undefined || (existingId || "") !== (requestedId || ""))
    return false;
  try {
    return mapData(JSON.parse(data)) === mapData(map);
  } catch {
    return false;
  }
}
