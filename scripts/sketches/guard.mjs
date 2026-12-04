// Preserve measured gains on the 23 book sketches. These are collection guards,
// not quality-checker tolerances or a promise for arbitrary source maps.
// ELK levels were reset on 4 Dec 2026 when overlapping boxes became hard
// defects: rejecting the candidate that put two boxes of book map 4-2 on top
// of each other costs about 1% pin distance and 8 bends, and gains rank order.
const levels = {
  elk: {
    natural: [103, 1442, 166.158932, 0, 0, 514],
    narrow: [99, 1434, 219.095766, 0, 0, 558],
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
