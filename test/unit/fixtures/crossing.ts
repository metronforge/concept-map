import { resolvedFixture } from "./map.js";

export function crossing() {
  const map = resolvedFixture();
  map.edges.ab.path = "M110 20 H150";
  // The unchanged edge's legal id also names a property of Object.prototype.
  map.edges = {
    ...map.edges,
    constructor: { from: "a", to: "b", path: "M130 0 V40" },
  };
  return map;
}
