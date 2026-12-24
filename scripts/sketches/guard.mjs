// Preserve measured gains on the 23 book sketches. These are collection guards,
// not quality-checker tolerances or a promise for arbitrary source maps.
// ELK levels were reset on 4 Dec 2026 when overlapping boxes became hard
// defects: rejecting the candidate that put two boxes of book map 4-2 on top
// of each other costs about 1% pin distance and 8 bends, and gains rank order.
// Levels reset on 6 Dec 2026 to reserve space for attached node elements:
// pin distance grows 1.1% for natural ELK (with 2 extra bends), 0.24% for
// narrow ELK and 0.26% for natural dagre. Order, defects and crossings hold.
// Narrow ELK pin distance reset on 7 Dec 2026 with author approval: building
// the viewport from occupied node extents costs 0.08% (219.629445 -> 219.807599).
// Order, hard defects, crossings and bends hold; per-map distance stays below 5%.
// Narrow levels recalibrated once on 11 Dec 2026 with author approval: the
// 39 em levels were recorded on drawings with stale box sizes. On the
// corrected sizes, at the commit before the placement-state unification
// and unchanged by it, narrow dagre reads 73 within-rank and 1293 rank pairs,
// pin distance 339.775401 (was 226.395284), 13 hard defects (was 7), 8
// crossings and 248 bends; narrow ELK reads 98 and 1433 pairs, distance
// 233.942781 (was 219.807599), no defects or crossings and 602 bends.
// Narrow levels reset on 24 Dec 2026 with author approval: box labels now get
// the space of the size readers see, so boxes at 39 em are larger. Narrow ELK
// reads 92 within-rank (was 98) and 1445 rank pairs (was 1433), distance
// 257.358190 and 608 bends (was 602). Narrow dagre reads 77 within-rank (was
// 73), distance 375.976036, 15 hard defects (was 13) and 259 bends (was 248).
const levels = {
  elk: {
    natural: [103, 1442, 167.979903, 0, 0, 516],
    narrow: [92, 1445, 257.35819, 0, 0, 608],
  },
  dagre: {
    natural: [64, 1289, 220.797475, 8, 6, 154],
    // 24 Dec 2026, approved scaled step numbers. Map 3-3 selects another
    // variant and 4-4 takes another route. Measured distance 403.66076035.
    narrow: [75, 1292, 403.660761, 17, 9, 251],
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
