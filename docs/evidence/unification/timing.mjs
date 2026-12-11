import { performance } from "node:perf_hooks";
// Usage, from the repository root after `npm run build`:
//   node docs/evidence/unification/timing.mjs "$PWD" > timing.json
// Prints the median of three layout runs per map and engine.
const root = process.argv[2];
const { bookMaps, exampleMaps, sketchSource, stripGeometry } = await import(
  root + "/scripts/comparison/maps.mjs"
);
const { layout } = await import(root + "/dist/layout/index.js");
const engines = {
  dagre: (await import(root + "/dist/layout/dagre.js")).dagreEngine,
  elk: (await import(root + "/dist/layout/elk.js")).elkEngine,
};
const corpus = [];
for (const m of bookMaps()) {
  corpus.push([`book ${m.id} plain`, stripGeometry(m.manual)]);
  corpus.push([`book ${m.id} sketch`, sketchSource(m.manual)]);
}
for (const m of exampleMaps()) corpus.push([`example ${m.id}`, m.source]);
const out = {};
for (const [engine, e] of Object.entries(engines)) {
  const times = [];
  for (const [name, map] of corpus) {
    const runs = [];
    let status = "ok";
    for (let r = 0; r < 3; r++) {
      const t = performance.now();
      try {
        await layout(map, e);
      } catch {
        status = "error";
      }
      runs.push(performance.now() - t);
    }
    runs.sort((a, b) => a - b);
    times.push({ name, ms: runs[1], status });
  }
  out[engine] = times;
}
console.log(JSON.stringify(out));
