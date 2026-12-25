// The CLI inlines this single browser bundle in preview and watch pages.
import { build } from "rolldown";
import { chmodSync } from "node:fs";

await build({
  input: "dist/dsl/cli/player.js",
  platform: "browser",
  output: {
    file: "dist/dsl/preview-player.js",
    format: "iife",
    codeSplitting: false,
    minify: true,
  },
});
chmodSync("dist/dsl/cli.js", 0o755);
