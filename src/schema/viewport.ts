/** Display bounds in mathematical map coordinates; legacy pairs start at zero. */
export function viewport(
  value: readonly [number, number] | readonly [number, number, number, number],
): [number, number, number, number] {
  return value.length === 2 ? [0, 0, value[0], value[1]] : [...value];
}
