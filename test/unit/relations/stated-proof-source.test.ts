import { expect, test } from "vitest";
import fc from "fast-check";
import { sourceCertificate } from "../../../src/layout/relations/stated-proof-source.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";

const coordinate = fc.integer({ min: -4096, max: 4096 });
const scene = fc.record({
  direction: fc.constantFrom("down" as const, "right" as const),
  members: fc.array(fc.integer({ min: 2, max: 4 }), {
    minLength: 1,
    maxLength: 4,
  }),
  centre: fc.tuple(coordinate, coordinate),
  rankGap: fc.integer({ min: 0, max: 128 }),
  crossGap: fc.integer({ min: 0, max: 128 }),
  padding: fc.integer({ min: 1, max: 128 }),
});

// Lane erasure must fail even when a checker rebuilds the same broken source.
// Expectations come from generated facts, never from a proof helper.
test("recorded proof sources preserve populated lanes, groups and pins after replay and caller edits", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      const lanes = facts.members.map((count, i) => ({
        id: `lane-${i}`,
        nodes: Array.from({ length: count }, (_, j) => `node-${i}-${j}`),
      }));
      lanes.splice(1, 0, { id: "empty", nodes: [] });
      const nodes = lanes.flatMap((lane) => lane.nodes);
      const pins = nodes.map((node, i) => ({
        node,
        at: [...facts.centre] as [number, number],
        path: `pins[${i}]`,
      }));
      const sameRank = [
        {
          nodes: nodes.slice(0, 2),
          path: "required-group",
          strength: "required" as const,
        },
      ];
      const input = {
        boxes: Object.fromEntries(nodes.map((node) => [node, [0, 0, 2, 4]])),
        direction: facts.direction,
        rankGap: facts.rankGap,
        crossGap: facts.crossGap,
        lanes: lanes.map((lane) => ({
          ...structuredClone(lane),
          lead: facts.padding,
          trail: facts.padding,
        })),
        pins: structuredClone(pins),
        sameRank: structuredClone(sameRank),
      } satisfies StatedInput;
      const expected = {
        direction: facts.direction,
        rankGap: facts.rankGap,
        crossGap: facts.crossGap,
        lanes,
        pins,
        sameRank,
        hints: [],
        policy: {
          ticksPerUnit: 64,
          sizeRounding: "ceil",
          pinAnchor: "exact-centre",
          sameRankAnchor: "leading-edge",
          centreEncoding: "doubled",
          laneGap: 0,
          emptyLaneExtent: 32,
        },
      };
      const certificate = sourceCertificate(input, [], "x", []);
      expect(certificate.source).toEqual(expected);
      const replay = JSON.parse(JSON.stringify(certificate));
      expect(replay.source).toEqual(expected);

      input.lanes[0].id = "changed";
      input.lanes[0].nodes.reverse();
      input.lanes[0].nodes.push("new-node");
      input.lanes.reverse();
      input.pins[0].at[0] += 1;
      input.pins[0].path = "changed-pin";
      input.sameRank[0].nodes.reverse();
      input.sameRank[0].path = "changed-group";
      expect(certificate.source).toEqual(expected);
      expect(replay.source).toEqual(expected);
    }),
    { numRuns: 100 },
  );
});
