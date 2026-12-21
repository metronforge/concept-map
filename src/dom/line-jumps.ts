/** Missing and bare attributes both mean on, including older server figures. */
export function lineJumpsEnabled(
  element: Element | null | undefined,
  attribute = "data-map-line-jumps",
) {
  return element?.getAttribute(attribute) !== "off";
}
