import { mount } from "svelte";
import "@metronforge/concept-map/element";
import "@metronforge/concept-map/css";
import map from "./map.json";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app"), props: { map } });
