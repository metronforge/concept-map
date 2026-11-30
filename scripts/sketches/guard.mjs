// Preserve measured gains on the 23 book sketches. These are collection guards,
// not quality-checker tolerances or a promise for arbitrary source maps.
const levels = {
  elk: {
    natural: [103, 1440, 164.625373, 0, 0, 506],
    narrow: [99, 1432, 217.547772, 0, 0, 550],
  },
  dagre: {
    natural: [64, 1289, 220.233943, 8, 6, 154],
    narrow: [79, 1293, 226.395284, 7, 8, 251],
  },
};

/** Only natural and 39 em have recorded baselines. Distances round up to the
 * next millionth of a drawing unit; all count guards use exact integers. */
export function guardSketchScores(summary, engine, widthEm) {
  const width =
    widthEm === undefined ? "natural" : widthEm === 39 ? "narrow" : null;
  if (!width) return;
  const [within, rank, distance, hard, crossings, bends] =
    levels[engine][width];
  const checks = [
    [summary.preferredWithinRankOrder.matching >= within, "within-rank order"],
    [summary.preferredRankOrder.matching >= rank, "rank order"],
    [summary.meanTranslatedPinDistance <= distance, "pin distance"],
    [summary.preferredHardDefects <= hard, "hard defects"],
    [summary.preferredCrossings <= crossings, "crossings"],
    [summary.preferredBends <= bends, "bends"],
  ];
  for (const [holds, measure] of checks)
    if (!holds)
      throw new Error(`${engine} ${width} sketches regressed on ${measure}`);
}
