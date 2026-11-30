/** Independently measured facts for one raw and refined sketch drawing. */
export interface SketchMeasures {
  readonly rawHard: number;
  readonly refinedHard: number;
  readonly rawCrossings: number;
  readonly refinedCrossings: number;
  readonly withinRank: number;
  readonly rank: number;
  readonly pinDistance: number;
  readonly bends: number;
}

const lower = [
  "rawHard",
  "refinedHard",
  "rawCrossings",
  "refinedCrossings",
] as const;
const higher = ["withinRank", "rank"] as const;

/** A guarded loss always wins over gains. Secondary gains decide only after
 * all guarded measures tie; an exact tie retains the existing drawing.
 * The caller must measure both drawings and verify the joint certificate. */
export function compareSketches(
  existing: SketchMeasures,
  joint: SketchMeasures,
): {
  variant: "existing" | "joint";
  reason: "regression" | "improvement" | "no-improvement";
  measures: (keyof SketchMeasures)[];
} {
  const regressed = [
    ...lower.filter((key) => joint[key] > existing[key]),
    ...higher.filter((key) => joint[key] < existing[key]),
  ];
  if (regressed.length)
    return { variant: "existing", reason: "regression", measures: regressed };
  const improved: (keyof SketchMeasures)[] = [
    ...lower.filter((key) => joint[key] < existing[key]),
    ...higher.filter((key) => joint[key] > existing[key]),
  ];
  if (!improved.length)
    for (const key of ["pinDistance", "bends"] as const)
      if (joint[key] < existing[key]) improved.push(key);
  return improved.length
    ? { variant: "joint", reason: "improvement", measures: improved }
    : { variant: "existing", reason: "no-improvement", measures: [] };
}
