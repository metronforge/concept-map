import { measuredObjectiveInput } from "../shadow/request.js";
import { matchesDeclaration } from "./sketch-declaration.js";
import type { LayoutProblem } from "../problem.js";
import { account, allocation, useBudget } from "../math/affine-account.js";
import type { Formula } from "../math/formula.js";
import { expectAffineMinimum } from "../math/objective-context.js";
import { verifyObjectiveLower } from "../math/objective-verifier.js";
import {
  createScope,
  originalDomain,
  withConditionalAssumptions,
} from "../math/scope.js";
import type { Scope } from "../math/scope.js";
import type { StatedSourceAuthority } from "../stated-source-authority.js";
import type { LayoutResult } from "../types.js";
import type { ObjectiveCertificate } from "./check-objective.js";
import { ratio } from "./rational.js";
import {
  liftedGraphPoint,
  sketchCoordinates,
  sketchLowerRows,
  supportVector,
} from "./sketch-lower-rows.js";
import { sketchSupport } from "./sketch-support.js";
import {
  freezeProgram,
  type SketchCheck,
  type SketchProgram,
} from "./sketch-program.js";

type SketchProof = SketchProgram & { certificate: ObjectiveCertificate };

/** Issue the expected scoped graph and objective before invoking the solver. */
export function prepareSketchMinimum(
  authority: StatedSourceAuthority,
  problem: LayoutProblem,
  expected: { start?: LayoutResult; parent?: Scope },
  program: SketchProgram,
): SketchCheck {
  const parent = expected.parent ?? authority.compiled.scope;
  const input = measuredObjectiveInput(authority.request, problem);
  const live =
    input !== undefined &&
    authority.compiled === authority.request.compiled &&
    authority.budget === authority.request.budget &&
    expected.start === program.initial &&
    parent.model === authority.compiled.model &&
    parent.domain === authority.compiled.scope.domain &&
    account(
      () =>
        freezeProgram(authority.budget, program) &&
        matchesDeclaration(authority, input, program),
    ) === true;
  return (boxes, certificate) =>
    live &&
    account(() =>
      replay(authority, parent, boxes, { ...program, certificate }),
    ) === true;
}

function replay(
  authority: StatedSourceAuthority,
  parent: Scope,
  boxes: LayoutResult["nodes"],
  proof: SketchProof,
) {
  const { budget } = authority;
  const dimension = parent.model.space.coordinates.length;
  const { flows, slopes } = proof.certificate;
  if (
    flows.length !== proof.graph.edges.length ||
    slopes.length !== proof.terms.length
  )
    return false;
  useBudget(() => budget.charge({ work: flows.length + slopes.length }));
  let active = 0n;
  for (const flow of flows) if (flow !== 0) active++;
  const slots =
    10n *
      BigInt(
        dimension + proof.terms.length + proof.graph.variables.length + 2,
      ) +
    active * (2n * BigInt(dimension) + 12n);
  const lease = allocation(budget, slots);
  try {
    useBudget(() => budget.charge({ work: Number(slots) }));
    const lower = proveLower(authority, boxes, proof);
    if (!lower) return false;
    try {
      const membership = authority.membership(parent, boxes);
      if (!membership) return false;
      membership.release();
      return true;
    } finally {
      lower.release();
    }
  } finally {
    lease.release();
  }
}

function proveLower(
  authority: StatedSourceAuthority,
  boxes: LayoutResult["nodes"],
  proof: SketchProof,
) {
  const { budget, compiled } = authority;
  const { system, graph, terms, certificate, axis } = proof;
  const vertices = sketchCoordinates(compiled.scope, system, graph, axis);
  if (!vertices) return;
  const positions = liftedGraphPoint(graph, vertices, boxes, axis);
  const support = sketchSupport(budget, graph, terms, positions, certificate);
  if (!support) return;
  const { space } = compiled.model;
  const dimension = space.coordinates.length;
  const rows = sketchLowerRows(
    budget,
    dimension,
    graph,
    vertices,
    certificate.flows,
  );
  if (!rows || support.offset + rows.contribution !== support.score) return;
  return replayLower(
    authority,
    rows,
    support,
    supportVector(dimension, vertices, support.coefficients),
    axis,
  );
}

function replayLower(
  authority: StatedSourceAuthority,
  rows: NonNullable<ReturnType<typeof sketchLowerRows>>,
  support: NonNullable<ReturnType<typeof sketchSupport>>,
  coefficients: ReturnType<typeof supportVector>,
  axis: SketchProgram["axis"],
) {
  const { budget, compiled } = authority;
  const scope = lowerScope(compiled.scope, rows);
  const expected = expectAffineMinimum(scope, {
    policy:
      axis === undefined
        ? "joint-sketch-weighted-l1-support"
        : "rank-arrow-weighted-l1-support",
    stage:
      axis === undefined ? "joint-sketch" : axis === 0 ? "cross-x" : "cross-y",
    unit: "tick",
    coefficients,
    offset: ratio(support.offset),
  });
  const checked = verifyObjectiveLower(
    expected,
    {
      expected,
      lower: ratio(support.score),
      terms: lowerTerms(scope.branch, rows.weights),
    },
    budget,
  );
  if (checked.kind === "checked") return checked.claim;
}

function lowerScope(
  parent: StatedSourceAuthority["compiled"]["scope"],
  rows: NonNullable<ReturnType<typeof sketchLowerRows>>,
) {
  const { space } = parent.model;
  const dimension = space.coordinates.length;
  const rational = createScope(
    parent.model,
    originalDomain(space, { kind: "rational" }),
  );
  const rowSlots = rows.occurrences.length * (dimension + 6) + 4;
  return withConditionalAssumptions(
    rational,
    {
      occurrences: rows.occurrences,
      formula: {
        kind: "and",
        children: rows.occurrences.map(({ id }) => ({
          kind: "atom",
          occurrence: id,
        })),
      },
    },
    rowSlots,
  );
}

function lowerTerms(branch: Formula, weights: ReturnType<typeof ratio>[]) {
  const restriction = branch.kind === "and" && branch.children[1];
  if (!restriction || restriction.kind !== "and") return [];
  return restriction.children.map((atom, index) => ({
    occurrence: (atom as Extract<Formula, { kind: "atom" }>).occurrence,
    weight: weights[index],
  }));
}
