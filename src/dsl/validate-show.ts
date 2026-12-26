import type { ShowPath } from "./ast.js";
import { DslModelError } from "./errors.js";
import { suggest } from "./suggestions.js";
import type { Program } from "./program-types.js";

import { propertyType } from "./presentation.js";

function suggestedPath(program: Program, path: string) {
  const [owner, property, ...rest] = path.split(".");
  if (property === undefined || rest.length) return undefined;
  const known = program.instances.find(({ name }) => name === owner);
  const instances = known ? [known] : program.instances;
  const candidates = instances.flatMap(
    ({ name, type }) =>
      program.entities
        .find((entity) => entity.name === type)
        ?.properties.map((field) =>
          known ? field.name : `${name}.${field.name}`,
        ) ?? [],
  );
  return known
    ? suggest(property, candidates, (name) => `${owner}.${name}`)
    : suggest(path, candidates);
}

export function validateShow(program: Program, paths: readonly ShowPath[]) {
  const seen = new Set<string>();
  for (const { names, span } of paths) {
    const path = names.join(".");
    const type = propertyType(program, names[0]!, names[1] ?? "");
    if (
      names.length > 2 &&
      type?.kind === "named" &&
      program.entities.some((item) => item.name === type.name)
    )
      throw new DslModelError(
        `show path "${path}" goes through a link`,
        span,
        undefined,
        { code: "invalid-target" },
      );
    if (!type || names.length !== 2)
      throw new DslModelError(
        `show: unknown property "${path}"`,
        span,
        undefined,
        { code: "unknown-property", fix: suggestedPath(program, path) },
      );
    if (seen.has(path))
      throw new DslModelError(
        `show: repeated path "${path}"`,
        span,
        undefined,
        { code: "duplicate-declaration" },
      );
    seen.add(path);
  }
}
