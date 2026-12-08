// The foundation consumes plain data. Accessors are not evaluated during validation.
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

export function identifier(value: unknown): string {
  if (typeof value !== "string" || value.length === 0)
    throw new TypeError("Expected a nonempty identifier");
  return value;
}

export function copyArray<T>(
  input: readonly unknown[],
  read: (value: unknown) => T,
): readonly T[] {
  const values: T[] = [];
  const length = input.length;
  for (let index = 0; index < length; index++)
    values.push(read(field(input, index)));
  return Object.freeze(values);
}
