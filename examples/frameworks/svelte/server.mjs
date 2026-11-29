import { readFile } from "node:fs/promises";
import { createServer } from "vite";
import { ResolvedMapSchema } from "@metronforge/concept-map";

const data = JSON.parse(await readFile(new URL("./map.json", import.meta.url)));
const map = ResolvedMapSchema.parse(data);
const vite = await createServer({ server: { middlewareMode: true } });
try {
  const { render } = await vite.ssrLoadModule("svelte/server");
  const { default: Server } = await vite.ssrLoadModule("/Server.svelte");
  process.stdout.write(render(Server, { props: { map } }).body);
} finally {
  await vite.close();
}
