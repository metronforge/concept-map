// Six frozen sketches, measured on main before removing the other fixtures.
// Within rank, across ranks, translated distance per box, hard, crossings, bends.
const levels = {
  elk: {
    natural: [29, 438, 167.463527, 0, 0, 144],
    narrow: [25, 431, 233.197297, 0, 0, 166],
  },
  dagre: {
    natural: [22, 421, 220.72434, 1, 3, 52], // approved by the author, #590
    narrow: [20, 422, 347.726228, 4, 4, 74], // approved by the author, #590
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
