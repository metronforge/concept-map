// Browser entry for previews: connects the concept-map player to the
// server-rendered figure inside #map-host. When the wide drawing does not
// fit, the player asks for a narrow layout of the embedded source map.
import { mount } from "@metronforge/concept-map/dom";
import { layoutNarrow } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const host = document.getElementById("map-host");
const map = JSON.parse(host.querySelector("[data-map-data]").textContent);
const source = JSON.parse(document.getElementById("source-map").textContent);
mount(host, map, {
  narrowLayout: (widthEm) => layoutNarrow(source, dagreEngine, widthEm),
});
