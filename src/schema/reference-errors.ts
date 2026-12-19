export function unique(
  ids: string[],
  path: string,
  kind: string,
  errors: string[],
  field = ".id",
) {
  const seen = new Set<string>();
  ids.forEach((id, i) => {
    if (seen.has(id))
      errors.push(`${path}[${i}]${field}: duplicate ${kind} “${id}”`);
    seen.add(id);
  });
}

export function pinOnce(
  node: string,
  path: string,
  pins: Map<string, string>,
  errors: string[],
) {
  const previous = pins.get(node);
  if (previous)
    errors.push(`${path}.node: duplicate pin for ${node} (${previous})`);
  else pins.set(node, path);
}
