import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import free from "../../../examples/free/map.json" with { type: "json" };
import { layout } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";

// Complete resolved maps before the crossing exemption. Both widths agree.
const elk = "0a587aab6d42f1d23832bde6ad059743d3254e929855aa09a25d82331d8f1ea9";
const dagre =
  "96198f2838e9f2c59fc37ec0d82d48010578f023e5616d2ab0e40a3fee03d3b1";
const dagreIntent =
  "dc1d1cdd9f08f4cc7c4e03e58a8ae3a1f3ba6c9cb3ede60058400d906d10d221";

for (const [engine, plain, withIntent] of [
  [elkEngine, elk, elk],
  [dagreEngine, dagre, dagreIntent],
] as const)
  for (const widthEm of [undefined, 39])
    for (const intent of [false, true])
      test(`${engine.name}: free example unchanged at ${widthEm ?? "natural"} width, intent ${intent}`, async () => {
        const drawing = await layout(free, engine, { widthEm, intent });
        expect(
          createHash("sha256").update(JSON.stringify(drawing)).digest("hex"),
        ).toBe(intent ? withIntent : plain);
      });
