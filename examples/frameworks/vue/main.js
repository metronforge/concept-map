import { createApp } from "vue";
import "@metronforge/concept-map/element";
import "@metronforge/concept-map/css";
import map from "./map.json";
import App from "./App.vue";

createApp(App, { map }).mount("#app");
