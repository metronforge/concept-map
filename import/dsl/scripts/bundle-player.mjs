// Bundles the concept-map player into one file that previews inline.
import { build } from "esbuild";

await build({
  entryPoints: ["scripts/player-entry.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  outfile: "dist/player.js",
  logLevel: "warning",
});
