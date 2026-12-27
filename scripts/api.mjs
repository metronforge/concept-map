import { Extractor, ExtractorConfig } from "@microsoft/api-extractor";
import {
  statSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";

// Resolve public cross-entry imports as a consumer does. In the checkout
// TypeScript treats self imports as private files of the current entry.
mkdirSync("reports", { recursive: true });
const root = mkdtempSync("reports/consumer-");
const dependency = root + "/node_modules/@metronforge/concept-map";
const declarations = {
  filter: (path) => statSync(path).isDirectory() || path.endsWith(".d.ts"),
};
try {
  writeFileSync(root + "/package.json", JSON.stringify({ type: "module" }));
  cpSync("dist", root + "/dist", { recursive: true, ...declarations });
  cpSync("package.json", dependency + "/package.json");
  cpSync(root + "/dist", dependency + "/dist", { recursive: true });
  const base = ExtractorConfig.loadFile("api-extractor.json");
  for (const [name, entry] of Object.entries({
    "concept-map": "index",
    dom: "dom/index",
    element: "element",
    layout: "layout/index",
    dagre: "layout/dagre",
    elk: "layout/elk",
    browser: "dom/measureLabel",
    timeline: "timeline/index",
    trace: "trace/index",
    color: "color/index",
    dsl: "dsl/index",
    playwright: "playwright/index",
  })) {
    const config = ExtractorConfig.prepare({
      configObject: {
        ...base,
        projectFolder: process.cwd(),
        mainEntryPointFilePath: `<projectFolder>/${root}/dist/${entry}.d.ts`,
        apiReport: {
          ...base.apiReport,
          reportFileName: `${name}.api.md`,
          ...((name === "dsl" || name === "playwright") && {
            tagsToReport: { "@experimental": true },
          }),
        },
      },
      configObjectFullPath: process.cwd() + "/api-extractor.json",
      packageJsonFullPath: process.cwd() + "/package.json",
    });
    if (
      !Extractor.invoke(config, {
        localBuild: process.argv.includes("--local"),
      }).succeeded
    )
      process.exitCode = 1;
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
