<script setup>
import { ref } from "vue";

defineProps({ map: Object });
const input = ref("url");
</script>

<template>
  <main>
    <button @click="input = 'object'">Use object</button>
    <button @click="input = 'hidden'">Hide map</button>
    <concept-map v-if="input === 'url'" src="/map.json" />
    <concept-map v-else-if="input === 'object'" :map="map" />
  </main>
</template>
