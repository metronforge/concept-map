// Read plain own data into owned values. Accessors are not invoked directly.
// Proxy descriptor traps can execute caller code; this is not a sandbox.
// Validate each captured datum without assuming it matches another observation.
export function record(value: unknown): object {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new TypeError("Expected a record");
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null)
    throw new TypeError("Expected a plain record");
  return value;
}

export function field(value: object, key: PropertyKey): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value"))
    throw new TypeError(`Missing data property ${String(key)}`);
  return descriptor.value;
}

export function array(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) throw new TypeError("Expected an array");
  return value;
}

/** Capture one native array-length datum without using the input's get trap. */
export function arrayLength(input: readonly unknown[]): number {
  const length = field(input, "length");
  if (
    typeof length !== "number" ||
    !Number.isInteger(length) ||
    length < 0 ||
    length > 0xffff_ffff
  )
    throw new TypeError("Invalid array length");
  return length;
}

export function identifier(value: unknown): string {
  if (typeof value !== "string" || value.length === 0)
    throw new TypeError("Expected a nonempty identifier");
  return value;
}

export function copyArray<T>(
  input: readonly unknown[],
  read: (value: unknown) => T,
  dimension?: number,
): readonly T[] {
  const length = arrayLength(input);
  if (dimension !== undefined && length !== dimension)
    throw new RangeError("Coordinate dimension mismatch");
  // Append as entries are validated; never preallocate from input metadata.
  const values: T[] = [];
  for (let index = 0; index < length; index++)
    values.push(read(field(input, index)));
  return Object.freeze(values);
}
