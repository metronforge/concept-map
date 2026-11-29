# Use a concept map in Svelte

The [running Svelte example](../../examples/frameworks/svelte/) uses Svelte 5
and a resolved map. Install its development dependencies with
`npm install --prefix examples/frameworks/svelte`, then run
`npm run dev --prefix examples/frameworks/svelte`. Svelte stays outside the
published library.

Import the element registration and stylesheet once. Use `src` for a URL,
or pass a JavaScript object to the element's `map` property:

```svelte
<script>
  import "@metronforge/concept-map/element";
  import "@metronforge/concept-map/css";
  import map from "./map.json";
</script>

<concept-map src="/map.json"></concept-map>
<concept-map {map}></concept-map>
```

The [example component](../../examples/frameworks/svelte/App.svelte) switches
between the two inputs and can hide the map. Svelte then removes the element;
its disconnected callback destroys the player and cancels pending work.
Use a resolved map here. A source map needs a layout engine; see
[automatic layout](../LAYOUT.md).

For server rendering, put `renderFigure` output inside the custom element.
The [server component](../../examples/frameworks/svelte/Server.svelte) is
rendered with Svelte's `render` function. The browser import of the element
then attaches controls to the existing figure:

```svelte
<script>
  import { renderFigure } from "@metronforge/concept-map";
  let { map } = $props();
</script>

<concept-map>{@html renderFigure(map)}</concept-map>
```

The library escapes map text and embeds map data in the figure. Include the
package stylesheet in the browser. Run
`npm run test:browser --prefix examples/frameworks/svelte` to check both
client inputs, unmount cleanup, and server markup hydration in Chromium.
