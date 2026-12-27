import { resolve } from "node:path";
import { build } from "vite";

export function buildClockExample(destination) {
  return build({
    configFile: false,
    root: "examples/clock",
    base: "./",
    build: {
      outDir: resolve(destination, "examples/clock"),
      emptyOutDir: false,
      target: "esnext",
    },
  });
}
