/**
 * Changes of space for exact placement (ADR 0032, decision 6). Drawing units
 * are what the SVG carries; ticks are integer multiples of 1/64 unit, the
 * library's grid. Every conversion between them, and every rounding of an
 * exact rational onto the grid, belongs here, with its direction in the name.
 * With `rational.ts` this module is the trusted kernel shared by the solver
 * and its checkers. The brands below exist only for the compiler.
 */
import type { Rational } from "../math/rational.js";

declare const space: unique symbol;
type In<Space extends string> = number & { readonly [space]: Space };

/** A coordinate or length in drawing units. */
export type Units = In<"units">;
/** An integer number of 1/64-unit grid steps. */
export type Ticks = In<"ticks">;

export const TICKS_PER_UNIT = 64;

/** Ticks rounded to the nearest step, halves toward plus infinity. */
export const ticksNearest = (value: number) =>
  Math.round(value * TICKS_PER_UNIT) as Ticks;

/** Ticks rounded toward plus infinity, so a measured extent never shrinks. */
export const ticksUp = (value: number) =>
  Math.ceil(value * TICKS_PER_UNIT) as Ticks;

/** Ticks rounded toward minus infinity. */
export const ticksDown = (value: number) =>
  Math.floor(value * TICKS_PER_UNIT) as Ticks;

/** Drawing units of a whole number of ticks. */
export const units = (ticks: number) => (ticks / TICKS_PER_UNIT) as Units;

/** A value moved to the nearest grid step, in drawing units. */
export const gridNearest = (value: number) => units(ticksNearest(value));

/** A value moved up to the next grid step, in drawing units. */
export const gridUp = (value: number) => units(ticksUp(value));

/** Exact ticks of a value on the grid, or undefined: claims can be extreme. */
export function exactTicks(value: number): bigint | undefined {
  if (typeof value !== "number") return undefined;
  const ticks = value * TICKS_PER_UNIT;
  return Number.isSafeInteger(ticks) ? BigInt(ticks) : undefined;
}

/** Exact nearest integer, with ties toward minus infinity, even below zero. */
export function roundRatio(numerator: bigint, denominator: bigint): bigint {
  const remainder = ((numerator % denominator) + denominator) % denominator;
  const floor = (numerator - remainder) / denominator;
  return floor + (2n * remainder > denominator ? 1n : 0n);
}

/** A rational tick value on the grid: the error is at most half a tick. */
export const quantize = (value: Rational) =>
  Number(roundRatio(value.numerator, value.denominator)) as Ticks;
