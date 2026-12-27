import "@metronforge/concept-map/css";
import { SourceMapSchema } from "@metronforge/concept-map";
import { mount } from "@metronforge/concept-map/dom";
import { layout, layoutNarrow } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";
import { timeline } from "@metronforge/concept-map/timeline";
import data from "../agent/map.json";
import { cues } from "./cues.js";

const source = SourceMapSchema.parse(data);
const map = await layout(source, dagreEngine);
const player = mount(document.querySelector("#map"), map, {
  fit: true,
  narrowLayout: (width, signal) =>
    layoutNarrow(source, dagreEngine, width, { signal }),
});
const line = timeline(map);
const url = URL.createObjectURL(cues(line));
const audio = new Audio(url);
let reading;
const slider = document.querySelector("#time");
slider.max = String(line.duration);

function follow() {
  reading = player.follow(line, () => audio.currentTime * 1000);
}

audio.addEventListener("timeupdate", () => {
  slider.value = String(audio.currentTime * 1000);
});
document.querySelector("#play").onclick = () => {
  if (!reading?.active) follow();
  void audio.play();
};
document.querySelector("#pause").onclick = () => audio.pause();
slider.oninput = () => {
  const time = Number(slider.value);
  audio.currentTime = time / 1000;
  player.show(line, time);
  follow();
};
player.root.addEventListener("mapchange", ({ detail }) => {
  // A reader action always stops the current subscription before this event.
  if (
    !reading?.active &&
    detail.scenario === line.scenario &&
    detail.mode === line.view
  ) {
    audio.currentTime = line.steps[detail.step].start / 1000;
    slider.value = String(line.steps[detail.step].start);
    follow();
  }
});
window.addEventListener("pagehide", () => audio.pause());
window.addEventListener("unload", () => URL.revokeObjectURL(url));
follow();
