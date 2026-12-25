import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { renderFigure } from "../../src/index.js";

// SHA-256 of JSON.stringify(drawing) followed by the complete figure on 9b0be58.
const original = {
  sketch: "b9d405dc49644f4e8e72484ccf5fcd5e419e8f2a71a65879a56091b081829eb4",
  "side-hints":
    "abc36d5264281d5de133cf31ebb758ea0051de967e05bfc44533dee501534cbd",
  "same-rank":
    "1953250d96703e4cfacef836f1fa35ed0f1db263642452b603bda9242d35738d",
  relations: "0e49ee6f6992a18b1844473e4ee4dd855044af834bef70e59deafad87e1daad3",
  gcd: "4ad428dcaccb39b26daf401affd12d9d7c411f3f10499aab66ce7a1bc302dce9",
  free: "2074232053432adf3828ac54d79eb3a6130cd0e32bf4e566e0c92870736f9e13",
  door: "ce82a19ea9c9b4829026b2b2a35f9af2e08ca4574b035e6a309bd6a3b35a0702",
  coffee: "62969356a28d2d6f7bd4a900d11cf19811ec1865245c3241a6e73788a95f4f15",
};
test("maps without kinds keep their drawing and markup in any rendering order", async () => {
  const examples = Object.entries(original);
  await fc.assert(
    fc.asyncProperty(
      fc.shuffledSubarray(examples, { minLength: examples.length }),
      async (order) => {
        for (const [id, expected] of order) {
          const source = JSON.parse(
            readFileSync(`examples/${id}/map.json`, "utf8"),
          );
          const drawing = await layout(source, dagreEngine);
          const digest = createHash("sha256")
            .update(JSON.stringify(drawing))
            .update(renderFigure(drawing))
            .digest("hex");
          expect(digest, id).toBe(expected);
        }
      },
    ),
    { numRuns: 3 },
  );
});
