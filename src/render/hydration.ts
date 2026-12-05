import { defaultStrings, type UiStrings } from "./panel.js";
import { mapData } from "./data.js";

/** Reuse a figure only when its embedded data, id and effective strings match the request. */
export function canHydrate(
  data: string | undefined,
  map: unknown,
  existingId?: string,
  requestedId?: string,
  existingStrings?: string,
  requestedStrings?: Partial<UiStrings>,
): boolean {
  if (data === undefined || (existingId || "") !== (requestedId || ""))
    return false;
  try {
    const strings =
      existingStrings === undefined ? {} : JSON.parse(existingStrings);
    return (
      mapData(JSON.parse(data)) === mapData(map) &&
      mapData({ ...defaultStrings, ...strings }) ===
        mapData({ ...defaultStrings, ...requestedStrings })
    );
  } catch {
    return false;
  }
}
