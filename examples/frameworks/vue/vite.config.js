import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: { isCustomElement: (tag) => tag === "concept-map" },
      },
    }),
  ],
  server: { host: "127.0.0.1" },
});
