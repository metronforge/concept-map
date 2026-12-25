// Browser entry for previews: connects the concept-map player to the
// server-rendered figure inside #map-host. When the wide drawing does not
// fit, the player asks for a narrow layout of the embedded source map.
import { mount } from "../../dom/index.js";
import { layoutNarrow } from "../../layout/layout-narrow.js";
import { dagreEngine } from "../../layout/dagre.js";

const host = document.getElementById("map-host")!;
const map = JSON.parse(host.querySelector("[data-map-data]")!.textContent!);
const source = JSON.parse(document.getElementById("source-map")!.textContent!);
mount(host, map, {
  fit: true,
  narrowLayout: (widthEm) => layoutNarrow(source, dagreEngine, widthEm),
});
