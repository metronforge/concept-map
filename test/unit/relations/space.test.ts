import { describe, expect, it } from "vitest";
import { ratio } from "../../../src/layout/relations/rational.js";
import {
  exactTicks,
  quantize,
  gridNearest,
  gridUp,
  roundRatio,
  ticksDown,
  ticksNearest,
  ticksUp,
  units,
} from "../../../src/layout/relations/space.js";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe("changes of space", () => {
  it("rounds every small fraction to its nearest integer, ties down", () => {
    for (const d of range(1, 16))
      for (const n of range(-300, 300)) {
        const k = roundRatio(BigInt(n), BigInt(d));
        // -1/2 <= k - n/d < 1/2: nearest, and a tie goes to the lower integer.
        const twice = 2n * (k * BigInt(d) - BigInt(n));
        expect(twice >= -BigInt(d) && twice < BigInt(d)).toBe(true);
        expect(quantize(ratio(BigInt(n), BigInt(d)))).toBe(Number(k));
      }
  });

  it("keeps whole ticks exact in both directions", () => {
    for (const k of range(-4096, 4096)) {
      const u = units(k);
      expect(ticksNearest(u)).toBe(k);
      expect(ticksUp(u)).toBe(k);
      expect(ticksDown(u)).toBe(k);
      expect(exactTicks(u)).toBe(BigInt(k));
    }
  });

  it("names its rounding direction between grid steps", () => {
    for (const k of range(-512, 512))
      for (const part of [1, 31, 32, 33, 63]) {
        const value = (k + part / 64) / 64;
        // Math.ceil and Math.round keep -0 as before; "+ 0" compares values.
        expect(ticksDown(value) + 0).toBe(k);
        expect(ticksUp(value) + 0).toBe(k + 1);
        expect(ticksNearest(value) + 0).toBe(part < 32 ? k : k + 1);
        expect(exactTicks(value)).toBeUndefined();
        expect(gridNearest(value) * 64 + 0).toBe(part < 32 ? k : k + 1);
        expect(gridUp(value) * 64 + 0).toBe(k + 1);
      }
  });

  it("refuses values that are not exact safe ticks", () => {
    expect(exactTicks(Number.MAX_SAFE_INTEGER)).toBeUndefined();
    expect(exactTicks(Number.NaN)).toBeUndefined();
    expect(exactTicks(Infinity)).toBeUndefined();
    expect(exactTicks("1" as unknown as number)).toBeUndefined();
  });
});
