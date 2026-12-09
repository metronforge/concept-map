import type { SourceMap } from "../../schema.js";
import type { ObserveSourceMeasurement } from "../build-problem.js";
import { resolveExistingAtWidth } from "../layout.js";
import { requireBudget, type Budget } from "../math/budget.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { SourceMapSchema } from "../../schema.js";
import type { LayoutEngine, LayoutOptions } from "../types.js";
import {
  compileMeasuredSource,
  type CompiledSource,
  type UnsupportedSource,
} from "./compile.js";
import {
  captureSamples,
  freezeMeasurement,
  missingMeasurement,
  unsafeMeasurement,
} from "./snapshot.js";
import { admit, interruption, storage, type UnfinishedShadow } from "./work.js";
import { unsupportedPaths } from "./rows.js";

export type ShadowAttempt =
  | CompiledSource
  | UnsupportedSource
  | UnfinishedShadow
  | Readonly<{
      kind: "unsupported";
      reason: "missing-measurement" | "unsafe-measurement";
    }>;

type Report = (result: ShadowAttempt, dispose?: () => void) => void;

interface Observation {
  readonly source: SourceMap;
  readonly problem: LayoutProblem;
  readonly replay: () => Measurer;
  readonly label: string;
  readonly widthEm: number | undefined;
}

function unsupportedMeasurement(error: unknown): ShadowAttempt | undefined {
  if (error === missingMeasurement)
    return Object.freeze({
      kind: "unsupported",
      reason: "missing-measurement",
    });
  if (error === unsafeMeasurement)
    return Object.freeze({ kind: "unsupported", reason: "unsafe-measurement" });
}
function compileObservation(
  observation: Observation,
  budget: Budget,
  report: Report,
) {
  const { source, problem, replay, label, widthEm } = observation;
  const owner = storage(budget);
  try {
    const paths = unsupportedPaths(source);
    if (paths.length)
      return report(Object.freeze({ kind: "unsupported", paths }));
    admit(() => budget.checkDimension(2 * problem.nodes.length));
    const snapshot = freezeMeasurement(
      source,
      problem,
      replay(),
      label,
      widthEm,
      owner,
    );
    const attempt = compileMeasuredSource(snapshot, owner);
    admit(() => budget.checkpoint());
    report(attempt, owner.release);
  } catch (error) {
    owner.release();
    report(unsupportedMeasurement(error) ?? interruption(error));
  }
}

function observe(
  budget: Budget,
  report: (result: ShadowAttempt, dispose?: () => void) => void,
): ObserveSourceMeasurement {
  let revision = 0;
  return (source, measurer, widthEm, measure) => {
    const samplesOwner = storage(budget);
    const samples = captureSamples(measurer, samplesOwner);
    const label = `measured-source:${++revision}`;
    let stopped: ShadowAttempt | undefined;
    return {
      measure: (text, style) => {
        const size = measure(text, style);
        if (!stopped) {
          try {
            samples.record(text, style, size);
          } catch (error) {
            stopped = unsupportedMeasurement(error) ?? interruption(error);
          }
        }
        return size;
      },
      observed: (problem) =>
        stopped
          ? report(stopped)
          : compileObservation(
              { source, problem, replay: samples.replay, label, widthEm },
              budget,
              report,
            ),
      dispose: samplesOwner.release,
    };
  };
}

function hasRequired(source: SourceMap): boolean {
  return Boolean(
    source.layout?.hints.some(({ strength }) => strength === "required") ||
    Object.keys(source.lanes).length,
  );
}

interface Request {
  readonly source: SourceMap;
  readonly engine: LayoutEngine;
  readonly measurer: Measurer;
  readonly options: LayoutOptions;
}

async function compareSource(request: Request, budget: Budget) {
  const { source, engine, measurer, options } = request;
  const shadow: ShadowAttempt[] = [];
  const disposers: (() => void)[] = [];
  const release = () => {
    for (const dispose of disposers) dispose();
    disposers.length = 0;
  };
  try {
    const capture = observe(budget, (attempt, dispose) => {
      shadow.push(attempt);
      if (dispose) disposers.push(dispose);
    });
    const legacy = await resolveExistingAtWidth(
      source,
      engine,
      measurer,
      options,
      capture,
    );
    return { legacy, shadow: Object.freeze(shadow), release };
  } catch (error) {
    release();
    throw error;
  }
}

/** Opt-in diagnostic entry to the real source path; legacy remains authoritative. */
export async function resolveSourceWithShadow(
  source: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutOptions,
  budget: Budget,
) {
  requireBudget(budget);
  const ownedSource = SourceMapSchema.parse(source);
  if (hasRequired(ownedSource))
    return compareSource(
      { source: ownedSource, engine, measurer, options },
      budget,
    );
  return {
    legacy: await resolveExistingAtWidth(
      ownedSource,
      engine,
      measurer,
      options,
    ),
    shadow: Object.freeze([]),
    release: () => {},
  };
}
