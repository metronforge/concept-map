import type { Budget } from "./math/budget.js";
import type { Formula, Occurrence } from "./math/formula.js";
import type { Scope } from "./math/scope.js";
import { admit } from "./shadow/work.js";

function opposes(budget: Budget, newRow: Occurrence, formula: Formula) {
  if (formula.kind !== "and") return false;
  admit(() => budget.charge({ work: formula.children.length }));
  return formula.children.some((atom) => {
    if (
      atom.kind !== "atom" ||
      atom.occurrence === newRow ||
      atom.occurrence.row.relation !== "le"
    )
      return false;
    const { coefficients } = atom.occurrence.row;
    admit(() => budget.charge({ work: coefficients.length }));
    return coefficients.some(({ numerator }, i) => {
      const added = newRow.row.coefficients[i]!.numerator;
      return (numerator < 0n && added > 0n) || (numerator > 0n && added < 0n);
    });
  });
}

/** Limit optional affine work to plausible interactions with mandatory inequalities. A
 * rejection here merely leaves the complete scoped route to its usual solver. */
export function worthAffineAttempt(
  scope: Scope,
  path: string,
  budget: Budget,
): boolean {
  const { selection, model } = scope;
  if (selection.kind !== "and") return false;
  admit(() =>
    budget.charge({
      work: selection.children.length + model.ledger.groups.length,
    }),
  );
  if (
    selection.children.some(
      (atom) => atom.kind !== "atom" || atom.occurrence.row.relation !== "le",
    )
  )
    return false;
  const prefix = path + ":";
  return selection.children.some((atom) => {
    if (atom.kind !== "atom" || !atom.occurrence.origin.startsWith(prefix))
      return false;
    const row = atom.occurrence;
    return model.ledger.groups.some(({ formula }) =>
      opposes(budget, row, formula),
    );
  });
}
