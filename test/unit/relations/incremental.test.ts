import { expect, it } from "vitest";
import fc from "fast-check";
import { normalizeRelations } from "../../../src/layout/relations/normalize.js";
import {
  extendLongestPaths,
  longestPaths,
} from "../../../src/layout/relations/paths.js";
import { systems } from "./systems.js";

it("matches full relaxation after each added relation", () => {
  fc.assert(
    fc.property(systems, (system) => {
      const initial = Array(system.variables.length + 1).fill(0);
      const graph = normalizeRelations({ ...system, relations: [] });
      let paths = longestPaths(graph, initial);
      if (paths.changed !== undefined) return;
      for (const [i, relation] of system.relations.entries()) {
        const next = normalizeRelations({
          ...system,
          relations: system.relations.slice(0, i + 1),
        });
        const added = next.edges.slice(graph.edges.length);
        paths = extendLongestPaths(next, paths, added);
        const full = longestPaths(next, initial);
        expect(paths.changed === undefined).toBe(full.changed === undefined);
        if (full.changed !== undefined) break;
        expect(paths.distances).toEqual(full.distances);
        graph.edges.push(...added);
      }
    }),
    { numRuns: 1000, seed: 84 },
  );
});
