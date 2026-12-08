import { ratio, type Rational } from "../relations/rational.js";
import { array, copyArray, field, identifier, record } from "./input.js";

export type ExactRational = Readonly<Rational>;
export type ExactVector = readonly ExactRational[];

interface Coordinate {
  readonly id: string;
  readonly unit: string;
}

export interface CoordinateSpace {
  readonly id: string;
  readonly frame: string;
  readonly coordinates: readonly Coordinate[];
}

export interface AffineRow {
  readonly relation: "eq" | "le";
  readonly coefficients: ExactVector;
  readonly bound: ExactRational;
}

const spaces = new WeakSet<CoordinateSpace>();

export function exactRational(input: unknown): ExactRational {
  const value = record(input);
  const numerator = field(value, "numerator");
  const denominator = field(value, "denominator");
  if (typeof numerator !== "bigint" || typeof denominator !== "bigint")
    throw new TypeError("Expected bigint rational terms");
  return Object.freeze(ratio(numerator, denominator));
}

export function coordinateSpace(input: unknown): CoordinateSpace {
  const value = record(input);
  const ids = new Set<string>();
  const coordinates = copyArray(array(field(value, "coordinates")), (item) => {
    const coordinate = record(item);
    const id = identifier(field(coordinate, "id"));
    if (ids.has(id)) throw new TypeError(`Duplicate coordinate ${id}`);
    ids.add(id);
    return Object.freeze({ id, unit: identifier(field(coordinate, "unit")) });
  });
  const space = Object.freeze({
    id: identifier(field(value, "id")),
    frame: identifier(field(value, "frame")),
    coordinates,
  });
  spaces.add(space);
  return space;
}

export function requireCoordinateSpace(input: unknown): CoordinateSpace {
  const space = record(input) as CoordinateSpace;
  if (!spaces.has(space)) throw new TypeError("Unvalidated coordinate space");
  return space;
}

export function exactVector(
  space: CoordinateSpace,
  input: unknown,
): ExactVector {
  requireCoordinateSpace(space);
  const values = array(input);
  if (values.length !== space.coordinates.length)
    throw new RangeError("Coordinate dimension mismatch");
  return copyArray(values, exactRational);
}

export function affineRow(space: CoordinateSpace, input: unknown): AffineRow {
  const value = record(input);
  const relation = field(value, "relation");
  if (relation !== "eq" && relation !== "le")
    throw new TypeError("Invalid affine row relation");
  return Object.freeze({
    relation,
    coefficients: exactVector(space, field(value, "coefficients")),
    bound: exactRational(field(value, "bound")),
  });
}
