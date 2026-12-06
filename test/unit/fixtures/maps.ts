import maps from "../../fixtures/book-maps.json" with { type: "json" };
import { ResolvedMapSchema } from "../../../src/schema";
export const resolvedMaps = () =>
  maps.map(({ id, map }) => ({ id, map: ResolvedMapSchema.parse(map) }));
