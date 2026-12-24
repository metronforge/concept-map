import map from "./map.json" with { type: "json" };
import { recorder } from "@metronforge/concept-map/trace";

const rec = recorder(map); // reads only map.nodes and map.edges
function gcd(a, b) {
  rec.step("Read the input");
  rec.hop("input", { a, b }, `a = ${a}, b = ${b}`);
  rec.hop("test");
  for (let loop = 1; b !== 0; loop++) {
    rec.step(`Loop ${loop}`);
    const r = a % b;
    rec.hop("remainder", { r }, `${a} mod ${b} = ${r}`);
    [a, b] = [b, r];
    rec.hop("update", { a, b }, `a = ${a}, b = ${b}`);
    rec.hop("test");
  }
  rec.step("Return the result");
  rec.hop("result", {}, `result = ${a}`);
  return a;
}
gcd(48, 18);
const scenario = rec.scenario({ id: "gcd-48-18", label: "gcd(48, 18)" });
console.log(JSON.stringify(scenario, null, 2));
