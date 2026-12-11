import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

interface Module {
  source: string;
  dependencies: {
    resolved: string;
    dynamic: boolean;
    dependencyTypes: string[];
  }[];
}

const foundation = "src/layout/math/";
const rational = "src/layout/math/rational.ts";
const projection = "src/layout/relations/stated-projection.ts";
const projectionItem = "src/layout/relations/stated-projection-item.ts";
const statedTypes = "src/layout/relations/stated-types.ts";
const statedAuthorityTypes = "src/layout/stated-authority-types.ts";
const statedMeasuredRequest = "src/layout/stated-measured-request.ts";
const observedMeasurement = "src/layout/shadow/observed-measurement.ts";
const statedAuthority = "src/layout/stated-source-authority.ts";
const premiseLift = "src/layout/relations/stated-premise-lift.ts";
const conditional = "src/layout/relations/stated-conditional.ts";
const conditionalRows = "src/layout/relations/stated-conditional-rows.ts";
const sketchDeclaration = "src/layout/relations/sketch-declaration.ts";
const sketchProgram = "src/layout/relations/sketch-program.ts";
const sketchCheck = "src/layout/relations/check-sketch-minimum.ts";
const finishSketch = "src/layout/finish-sketch.ts";
const sketchRequest = "src/layout/finish-sketch-request.ts";
const winningAxes = "src/layout/relations/stated-winning.ts";
const statedExclusion = "src/layout/relations/stated-source-exclusion.ts";
const applicationCorrespondence =
  "src/layout/difference/correspondence-application.ts";
const laneCorrespondence = "src/layout/difference/correspondence-lanes.ts";
const sameRankRequest = "src/layout/rank-request.ts";
const freeRankAuthority = "src/layout/free-rank-authority.ts";
const rankSourceProof = "src/layout/rank-source-proof.ts";

const affinePreflight = "src/layout/stated-affine-preflight.ts";
const statedAffine = "src/layout/stated-affine.ts";
const statedGrid = "src/layout/stated-grid.ts";
const gridOwner = "src/layout/stated-grid-owner.ts";
const selectedProposal = "src/layout/stated-selection-proposal.ts";
const statedRequest = "src/layout/place-stated-request.ts";
const statedStage = "src/layout/place-relations.ts";
const statedFallback = "src/layout/stated-fallback.ts";
const statedPreferences = "src/layout/stated-preferences.ts";
const statedCandidate = "src/layout/stated-preference-candidate.ts";

const rankPreferenceRequest = "src/layout/rank-preference-request.ts";
const rankPreferences = "src/layout/rank-preferences.ts";
const rankPreferenceWitness = "src/layout/rank-preference-witness.ts";

const internalAdapters = new Map([
  [sketchDeclaration, ["affine-account"]],
  ["src/layout/shadow/objective-input.ts", ["budget"]],
  [sketchProgram, ["affine-account", "budget"]],
  [
    sketchCheck,
    ["affine-account", "objective-context", "objective-verifier", "scope"],
  ],
  ["src/layout/relations/sketch-support.ts", ["affine-account", "budget"]],
  [
    "src/layout/relations/sketch-lower-rows.ts",
    ["affine-account", "budget", "formula", "scope"],
  ],
  [statedAuthorityTypes, ["proof-receipt", "scope"]],
  [
    rankSourceProof,
    [
      "affine-feasibility",
      "affine-reduction",
      "budget",
      "proof",
      "proof-context",
      "scope",
    ],
  ],
  [
    rankPreferences,
    ["budget", "proof-receipt", "revision-meter", "revision-trial", "scope"],
  ],
  [
    rankPreferenceWitness,
    ["budget", "proof", "proof-context", "proof-receipt", "scope"],
  ],
  ["src/layout/policy/preference-route.ts", ["budget", "scope"]],
  [
    "src/layout/policy/preference-scope.ts",
    ["budget", "formula", "ledger", "revision-meter", "scope"],
  ],
  [
    "src/layout/policy/relation-port.ts",
    ["budget", "ledger", "resource-values", "scope"],
  ],
  [
    "src/layout/policy/relation-preferences.ts",
    ["budget", "revision-meter", "revision-trial", "scope"],
  ],
  ["src/layout/shadow/compile.ts", ["ledger", "scope", "values"]],
  [observedMeasurement, ["budget", "invocation"]],
  ["src/layout/shadow/placement-limits.ts", ["budget"]],
  [statedMeasuredRequest, ["invocation"]],
  ["src/layout/shadow/request.ts", ["budget", "invocation"]],
  ["src/layout/shadow/selection.ts", ["budget", "scope"]],
  ["src/layout/shadow/source.ts", ["budget"]],
  ["src/layout/shadow/work.ts", ["budget", "resource-values"]],
  ["src/layout/difference/admission.ts", ["budget", "proof"]],
  [
    "src/layout/exact/singleton.ts",
    ["budget", "proof", "proof-context", "scope", "singleton"],
  ],
  ["src/layout/exact/placement.ts", ["invocation"]],
  ["src/layout/difference/correspondence.ts", ["budget"]],
  [laneCorrespondence, ["budget", "formula"]],
  [applicationCorrespondence, ["budget"]],
  ["src/layout/difference/correspondence-predicate.ts", ["formula"]],
  [
    "src/layout/difference/correspondence-selection.ts",
    ["affine-account", "budget", "formula", "scope"],
  ],
  ["src/layout/difference/fixed.ts", ["budget", "scope", "singleton"]],
  ["src/layout/difference/graph.ts", ["budget", "formula", "scope"]],
  ["src/layout/difference/rows.ts", ["budget", "formula", "scope"]],
  [
    "src/layout/difference/placement.ts",
    ["invocation", "proof", "proof-context"],
  ],
  [
    statedAuthority,
    ["budget", "invocation", "proof", "proof-context", "scope"],
  ],
  [projection, ["budget", "formula", "scope"]],
  [projectionItem, ["formula"]],
  [statedTypes, ["formula"]],
  [statedPreferences, ["revision-trial", "scope"]],
  [selectedProposal, ["scope"]],
  [
    statedGrid,
    [
      "budget",
      "grid-arithmetic",
      "grid-lattice",
      "grid-search",
      "proof",
      "scope",
    ],
  ],
  [gridOwner, ["budget", "grid-lattice", "scope"]],
  [affinePreflight, ["budget", "formula", "scope"]],
  [
    statedAffine,
    [
      "affine-feasibility",
      "affine-reduction",
      "affine-view",
      "budget",
      "proof",
      "proof-context",
      "scope",
    ],
  ],
  [statedCandidate, ["proof", "scope"]],
  [
    conditional,
    ["affine-account", "budget", "formula", "proof-context", "proof", "scope"],
  ],
  [conditionalRows, ["affine-account", "budget", "formula", "scope"]],
  [winningAxes, ["affine-account", "budget", "scope"]],
  [premiseLift, ["affine-account", "budget", "formula"]],
  [
    statedExclusion,
    [
      "affine-account",
      "budget",
      "formula",
      "grid-obstruction",
      "proof",
      "proof-context",
      "proof-work",
      "scope",
    ],
  ],
]);

const difference = "src/layout/difference/";
const exact = "src/layout/exact/";
const composed = "src/layout/place-composed-hints.ts";
const shadow = "src/layout/shadow/";
const shadowImports = new Map([
  [statedMeasuredRequest, ["observed-measurement.ts", "request.ts"]],
  [affinePreflight, ["work.ts"]],
  [statedGrid, ["work.ts"]],
  [gridOwner, ["work.ts"]],
  [sketchCheck, ["request.ts"]],
  [sketchDeclaration, ["objective-input.ts"]],
  [`${difference}admission.ts`, ["snapshot.ts", "work.ts"]],
  [`${exact}singleton.ts`, ["work.ts"]],
  [`${exact}placement.ts`, ["request.ts"]],
  [`${difference}compatibility.ts`, ["snapshot.ts"]],
  [`${difference}correspondence.ts`, ["compile.ts", "snapshot.ts", "work.ts"]],
  [
    `${difference}correspondence-selection.ts`,
    ["compile.ts", "snapshot.ts", "work.ts"],
  ],
  [`${difference}fixed.ts`, ["work.ts"]],
  [`${difference}graph.ts`, ["work.ts"]],
  [`${difference}rows.ts`, ["work.ts"]],
  [`${difference}placement.ts`, ["request.ts"]],
  [statedAuthority, ["request.ts", "selection.ts", "snapshot.ts", "work.ts"]],
  [statedAuthorityTypes, ["request.ts", "selection.ts"]],
  [laneCorrespondence, ["lane-rows.ts", "work.ts"]],
  [applicationCorrespondence, ["snapshot.ts", "work.ts"]],
  [statedExclusion, ["compile.ts"]],
  [premiseLift, ["compile.ts"]],
  [projection, ["compile.ts", "work.ts"]],
]);

// Algorithms that moved from relations into the component (ADR 0034); the
// correspondence adapters already used them at runtime.
const movedAlgorithms = new Set(
  "arrow-terms check-objective min-cost-flow reduce-objective affine-rows affine-simplex bounds check check-grid-contradiction check-mixed-contradiction check-mixed-feasible check-mixed-grid check-mixed-variation check-witness explain free-witness grid-contradiction grid-neighbourhood implication integer-lattice joint-reduction lattice-grid mixed-grid mixed-input mixed-result mixed-rows normalize paths result solve space state-place state-round stated-measurements types"
    .split(" ")
    .map((name) => `${name}.ts`),
);

function privatePath(
  source: string,
  { resolved, dynamic, dependencyTypes }: Module["dependencies"][number],
): void {
  const typeOnly = dependencyTypes.includes("type-only");
  if (
    source === `${difference}correspondence-predicate.ts` &&
    resolved === `${foundation}formula.ts`
  )
    expect(typeOnly, `${source} imports formula at runtime`).toBe(true);
  if (
    (source === laneCorrespondence || source === applicationCorrespondence) &&
    resolved.startsWith(foundation) &&
    !movedAlgorithms.has(resolved.slice(foundation.length))
  )
    expect(typeOnly, `${source} imports foundation code at runtime`).toBe(true);
  if (resolved === rankSourceProof)
    expect(
      ((source === sameRankRequest || source === freeRankAuthority) &&
        dynamic &&
        !typeOnly) ||
        (source === rankPreferences && !dynamic && !typeOnly),
      `${source} imports same-rank source proof`,
    ).toBe(true);
  if (resolved === sameRankRequest)
    expect(
      source === "src/layout/place-other-hints.ts" && dynamic && !typeOnly,
      `${source} imports the same-rank request adapter`,
    ).toBe(true);
  if (resolved === freeRankAuthority)
    expect(
      source === "src/layout/place-free.ts" && !dynamic && !typeOnly,
      `${source} imports the free-stage rank authority adapter`,
    ).toBe(true);
  if (resolved === statedAuthorityTypes)
    expect(
      (source === statedAuthority ||
        source === statedGrid ||
        source === statedAffine) &&
        typeOnly,
      source,
    ).toBe(true);
  if (resolved === statedAuthority)
    expect(
      ((source === composed ||
        source === sameRankRequest ||
        source === freeRankAuthority) &&
        dynamic &&
        !typeOnly) ||
        (source === sketchRequest && dynamic && !typeOnly) ||
        ((source === sketchCheck ||
          source === sketchDeclaration ||
          source === "src/layout/place-relations.ts" ||
          source === freeRankAuthority ||
          source === statedPreferences ||
          source === selectedProposal ||
          source === statedCandidate ||
          source === sameRankRequest ||
          source === rankPreferenceRequest ||
          source === rankPreferences ||
          source === rankPreferenceWitness) &&
          typeOnly),
      `${source} imports the measured stated authority`,
    ).toBe(true);
  if (resolved === sketchRequest)
    expect(
      source === "src/layout/layout.ts" && dynamic && !typeOnly,
      `${source} imports the measured sketch request`,
    ).toBe(true);
  if (resolved === finishSketch)
    expect(source === sketchRequest && !dynamic && !typeOnly, source).toBe(
      true,
    );
  if (resolved === sketchCheck)
    expect(
      ((source === sketchRequest && dynamic) ||
        (source === rankPreferences && !dynamic)) &&
        !typeOnly,
      source,
    ).toBe(true);
  if (resolved === statedRequest)
    expect(source === composed && dynamic && !typeOnly, source).toBe(true);
  if (resolved === statedStage)
    expect(source === statedRequest && !dynamic && !typeOnly, source).toBe(
      true,
    );
  if (resolved === statedFallback)
    expect(
      (source === statedRequest && !dynamic && !typeOnly) ||
        (source === statedStage && typeOnly),
      `${source} imports fallback selection policy`,
    ).toBe(true);
  if (resolved === statedPreferences)
    expect(
      (source === composed && dynamic && !typeOnly) ||
        (source === "src/layout/place-relations.ts" && typeOnly),
      `${source} imports scoped preference selection`,
    ).toBe(true);
  if (
    resolved === statedGrid ||
    resolved === statedAffine ||
    resolved === selectedProposal
  )
    expect(source === statedPreferences && !dynamic && !typeOnly, source).toBe(
      true,
    );
  if (resolved === affinePreflight)
    expect(source === statedAffine && !dynamic && !typeOnly, source).toBe(true);
  if (resolved === gridOwner)
    expect(
      (source === statedGrid || source === statedAffine) &&
        !dynamic &&
        !typeOnly,
      source,
    ).toBe(true);
  if (resolved === statedCandidate)
    expect(
      (source === statedPreferences && !dynamic && !typeOnly) ||
        (source === selectedProposal && typeOnly),
      source,
    ).toBe(true);
  if (resolved === rankPreferenceRequest)
    expect(
      (source === sameRankRequest || source === freeRankAuthority) &&
        !dynamic &&
        !typeOnly,
      source,
    ).toBe(true);
  if (resolved === rankPreferences)
    expect(
      source === rankPreferenceRequest && dynamic && !typeOnly,
      source,
    ).toBe(true);
  if (resolved === rankPreferenceWitness)
    expect(source === rankPreferences && !dynamic && !typeOnly, source).toBe(
      true,
    );
  if (resolved === projection)
    expect(
      (source === statedAuthority && !dynamic && !typeOnly) ||
        (source === statedTypes && typeOnly),
      source,
    ).toBe(true);
  if (resolved === projectionItem)
    expect(source === projection && !dynamic && !typeOnly, source).toBe(true);
  if (resolved === premiseLift)
    expect(
      (source === statedExclusion || source === conditional) &&
        !dynamic &&
        !typeOnly,
      source,
    ).toBe(true);
  if (resolved === conditional || resolved === winningAxes)
    expect(
      (source === statedAuthority || source === selectedProposal) &&
        !dynamic &&
        !typeOnly,
      `${source} imports scoped stated checks`,
    ).toBe(true);
  if (resolved === statedExclusion)
    expect(
      (source === statedAuthority || source === selectedProposal) &&
        !dynamic &&
        !typeOnly,
      `${source} imports stated source exclusion replay`,
    ).toBe(true);
  if (resolved === `${shadow}selection.ts`)
    expect(
      (source === statedAuthority && !dynamic && !typeOnly) ||
        (source === statedAuthorityTypes && typeOnly),
      `${source} imports measured source selection`,
    ).toBe(true);
  if (resolved === composed)
    expect(source === "src/layout/place-with-hints.ts" && dynamic, source).toBe(
      true,
    );
  if (resolved.startsWith(exact) && !source.startsWith(exact))
    expect(
      (source === composed &&
        (resolved === `${exact}envelope.ts` ||
          (dynamic && resolved === `${exact}placement.ts`))) ||
        (source === `${shadow}request.ts` &&
          resolved === `${exact}envelope.ts` &&
          !dynamic &&
          !typeOnly),
      source,
    ).toBe(true);
  if (resolved.startsWith(difference) && !source.startsWith(difference))
    expect(
      (source === composed &&
        (resolved === `${difference}envelope.ts` ||
          (dynamic && resolved === `${difference}placement.ts`))) ||
        (source === `${exact}singleton.ts` &&
          resolved === `${difference}rows.ts`) ||
        (source === `${exact}placement.ts` &&
          (resolved === `${difference}admission.ts` ||
            resolved === `${difference}correspondence.ts`)) ||
        (source === statedAuthority &&
          (resolved === `${difference}compatibility.ts` ||
            resolved === `${difference}correspondence.ts` ||
            resolved === `${difference}lane-compatibility.ts`)) ||
        ((source === `${shadow}selection.ts` ||
          source === statedExclusion ||
          source === selectedProposal) &&
          resolved === `${difference}correspondence-selection.ts`) ||
        (source === `${shadow}request.ts` &&
          (resolved === `${difference}correspondence.ts` ||
            resolved === applicationCorrespondence) &&
          !dynamic &&
          !typeOnly),
      `${source} imports exact placement`,
    ).toBe(true);
  if (resolved === statedMeasuredRequest)
    expect(source === statedAuthority && !dynamic && !typeOnly, source).toBe(
      true,
    );
  if (resolved.startsWith(shadow) && !source.startsWith(shadow))
    expect(
      shadowImports.get(source)?.includes(resolved.slice(shadow.length)) ||
        (source === "src/layout/width-identity.ts" &&
          resolved === observedMeasurement &&
          dynamic) ||
        ((source === `${difference}correspondence-frame.ts` ||
          source === statedAuthority ||
          source === laneCorrespondence ||
          source === applicationCorrespondence) &&
          resolved === `${shadow}compile.ts` &&
          typeOnly),
      `${source} imports shadow execution`,
    ).toBe(true);
}

// The exact kernel moved from relations into the foundation. Every layer may
// use it, and its own edges stay as audited.
const kernelEdges = new Map([
  ["integer-hermite.ts", []],
  ["affine-state.ts", ["linear.ts", "rational.ts", "rational-operations.ts"]],
  ["linear.ts", ["rational.ts"]],
  [
    "exact-simplex.ts",
    ["rational.ts", "rational-operations.ts", "simplex-tableau.ts"],
  ],
  ["simplex-tableau.ts", ["rational.ts", "rational-operations.ts"]],
  ["rational-operations.ts", ["rational.ts"]],
  ["rational.ts", []],
  ["placement-state.ts", ["rational.ts", "affine-state.ts"]],
  [
    "placement-solve.ts",
    ["rational.ts", "exact-simplex.ts", "placement-state.ts"],
  ],
  ["placement-grid.ts", ["rational.ts", "placement-state.ts"]],
  ["placement-explanation.ts", ["placement-state.ts", "placement-solve.ts"]],
]);
const namedEdge = (edges: readonly string[] | undefined, target: string) =>
  edges?.some((file) => target === foundation + file) ?? false;
const kernelFile = (path: string) =>
  path.startsWith(foundation) && kernelEdges.has(path.slice(foundation.length));

test("foundation stays neutral; preference and shadow adapters stay isolated", () => {
  const graph = execFileSync(
    process.execPath,
    [
      "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs",
      "src",
      "--config",
      ".dependency-cruiser.cjs",
      "--output-type",
      "json",
    ],
    { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
  );
  const { modules } = JSON.parse(graph) as { modules: Module[] };
  // Both admitted source envelopes must reach the same original-row operation.
  for (const adapter of [difference + "fixed.ts", exact + "singleton.ts"]) {
    const imports = modules.find(
      ({ source }) => source === adapter,
    )?.dependencies;
    expect(
      imports?.map(({ resolved }) => resolved),
      adapter,
    ).toContain(foundation + "singleton.ts");
  }
  expect(modules.some(({ source }) => source.startsWith(foundation))).toBe(
    true,
  );
  expect(
    modules.find(({ source }) => source === rational)?.dependencies,
  ).toEqual([]);
  for (const { source, dependencies } of modules) {
    for (const dependency of dependencies) privatePath(source, dependency);
    if (!source.startsWith("src/layout/policy/"))
      for (const { resolved, dynamic, dependencyTypes } of dependencies) {
        if (!resolved.startsWith("src/layout/policy/")) continue;
        const typeOnly = dependencyTypes.includes("type-only");
        expect(
          (source === rankPreferences &&
            resolved === "src/layout/policy/preference-scope.ts" &&
            !dynamic &&
            !typeOnly) ||
            ((source === statedPreferences ||
              source === statedCandidate ||
              source === selectedProposal) &&
              resolved === "src/layout/policy/relation-port.ts" &&
              typeOnly) ||
            (source === statedPreferences &&
              resolved === "src/layout/policy/relation-preferences.ts" &&
              !dynamic &&
              !typeOnly),
          `${source} imports ${resolved}`,
        ).toBe(true);
      }
    for (const { resolved } of dependencies) {
      if (kernelFile(source))
        expect(
          namedEdge(kernelEdges.get(source.slice(foundation.length)), resolved),
          `${source} imports ${resolved}`,
        ).toBe(true);
      if (source.startsWith(foundation))
        expect(
          resolved.startsWith(foundation),
          `${source} imports ${resolved}`,
        ).toBe(true);
      // ADR 0034: every layer may use the one placement component; the
      // component itself imports only itself (checked above and by the
      // dependency rule).
    }
  }
});
