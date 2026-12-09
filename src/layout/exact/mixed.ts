import type { Budget } from "../math/budget.js";
import { affineFeasibility } from "../math/affine-feasibility.js";
import { reduceAffine } from "../math/affine-reduction.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import {
  createScope,
  originalDomain,
  requireScope,
  type Scope,
} from "../math/scope.js";
import { admit } from "../shadow/work.js";
import { auditCoordinate } from "./objective.js";

const producerAllowance = {
  storage: 6000,
  counters: {
    work: 27000,
    arithmetic: 5500,
    booleanNodes: 180,
    allocatedSlots: 11000,
  },
};

type AuditAllowance = Parameters<typeof auditCoordinate>[4];

export function checkMixed(
  scope: Scope,
  budget: Budget,
  axis: string,
  auditAllowance?: AuditAllowance,
) {
  const { branch, selection, domain } = requireScope(scope);
  if (
    branch.kind !== "true" ||
    selection.kind !== "true" ||
    domain.kind !== "grid" ||
    domain.step.numerator !== 1n ||
    domain.step.denominator !== 1n
  )
    return { kind: "unsupported", reason: "scope" } as const;
  const producer = admit(() => budget.reserve(producerAllowance));
  try {
    return compute(scope, budget, producer, axis, auditAllowance);
  } finally {
    producer.finish();
  }
}

function compute(
  scope: Scope,
  budget: Budget,
  producer: Budget,
  axis: string,
  allowance?: AuditAllowance,
) {
  // This adapter admits only the unbranched complete source conjunction.
  const rational = createScope(
    scope.model,
    originalDomain(scope.model.space, { kind: "rational" }),
  );
  const reduced = reduceAffine(rational, producer);
  if (reduced.kind === "linear-candidate") {
    try {
      return checkEmpty(scope, budget, reduced.terms);
    } finally {
      reduced.release();
    }
  }
  if (reduced.kind !== "view") return reduced;
  const { view } = reduced;
  try {
    return checkView(scope, rational, budget, view, axis, allowance);
  } finally {
    view.release();
  }
}

function checkView(
  scope: Scope,
  rational: Scope,
  budget: Budget,
  view: Extract<ReturnType<typeof reduceAffine>, { kind: "view" }>["view"],
  axis: string,
  allowance?: AuditAllowance,
) {
  if (!view.complete || view.kernel.length) return { kind: "unfixed" } as const;
  const result = affineFeasibility(view);
  if (result.kind !== "point-candidate" && result.kind !== "linear-candidate")
    return result;
  try {
    if (result.kind === "linear-candidate")
      return checkEmpty(scope, budget, result.terms);
    if (result.point.some((coordinate) => coordinate.denominator !== 1n))
      return { kind: "off-grid" } as const;
    const checked = verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point: result.point },
      budget,
    );
    if (checked.kind !== "checked") return checked;
    return {
      ...checked,
      objective: auditCoordinate(rational, result, axis, budget, allowance),
    };
  } finally {
    result.release();
  }
}

function checkEmpty(
  scope: Scope,
  budget: Budget,
  terms: Extract<
    ReturnType<typeof reduceAffine>,
    { kind: "linear-candidate" }
  >["terms"],
) {
  return verify(
    expectProof(scope, "empty"),
    { scope, rule: "linear", terms },
    budget,
  );
}
