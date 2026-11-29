<script>
  let { map } = $props();
  let input = $state("url");
</script>

<main>
  <button onclick={() => (input = "object")}>Use object</button>
  <button onclick={() => (input = "hidden")}>Hide map</button>
  {#if input === "url"}
    <concept-map src="/map.json"></concept-map>
  {:else if input === "object"}
    <concept-map {map}></concept-map>
  {/if}
</main>
