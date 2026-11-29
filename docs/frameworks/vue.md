# Use a concept map in Vue

The [running Vue example](../../examples/frameworks/vue/) uses Vue 3 and a
resolved map. Install its development dependencies with
`npm install --prefix examples/frameworks/vue`, then run
`npm run dev --prefix examples/frameworks/vue`. Vue stays outside the
published library.

Import the element registration and stylesheet once. Use `src` for a URL,
or bind a JavaScript object to the element's `map` property:

```vue
<script setup>
import "@metronforge/concept-map/element";
import "@metronforge/concept-map/css";
import map from "./map.json";
</script>

<template>
  <concept-map src="/map.json" />
  <concept-map :map="map" />
</template>
```

The [example component](../../examples/frameworks/vue/App.vue) switches
between the two inputs and can hide the map. Vue then removes the element;
its disconnected callback destroys the player and cancels pending work.
Use a resolved map here. A source map needs a layout engine; see
[automatic layout](../LAYOUT.md).

For server rendering, put `renderFigure` output inside the custom element.
The [server script](../../examples/frameworks/vue/server.mjs) uses Vue's
`renderToString`. The browser import of the element then attaches controls
to the existing figure:

```js
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { renderFigure } from "@metronforge/concept-map";

const app = createSSRApp({
  render: () => h("concept-map", { innerHTML: renderFigure(map) }),
});
const html = await renderToString(app);
```

The library escapes map text and embeds map data in the figure. Include the
package stylesheet in the browser. Run
`npm run test:browser --prefix examples/frameworks/vue` to check both client
inputs, unmount cleanup, and server markup hydration in Chromium.
