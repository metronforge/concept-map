<script>
  import { renderFigure } from "@metronforge/concept-map";

  let { map } = $props();
</script>

<concept-map>{@html renderFigure(map)}</concept-map>
