const MAX_DISTANCE = 2;

/** Damerau-Levenshtein within the only edit band that can produce advice. */
function distance(a: string, b: string): number {
  const rows = [
    new Map([
      [0, 0],
      [1, 1],
      [2, 2],
    ]),
  ];
  const lastRow = new Map<string, number>();
  const at = (i: number, j: number): number => rows[i]?.get(j) ?? Infinity;
  for (let i = 1; i <= a.length; i++) {
    const row = new Map([[0, i]]);
    rows.push(row);
    const first = Math.max(1, i - MAX_DISTANCE);
    const letter = a[i - 1]!;
    let lastColumn = 0;
    // One edit may sit between the exchanged characters.
    for (let j = Math.max(1, first - MAX_DISTANCE); j < first; j++)
      if (letter === b[j - 1]) lastColumn = j;
    for (let j = first; j <= Math.min(b.length, i + MAX_DISTANCE); j++) {
      const other = b[j - 1]!;
      const upper = lastRow.get(other) ?? 0;
      const swap =
        at(upper - 1, lastColumn - 1) + (i - upper) + (j - lastColumn) - 1;
      row.set(
        j,
        Math.min(
          at(i - 1, j) + 1,
          at(i, j - 1) + 1,
          at(i - 1, j - 1) + Number(letter !== other),
          swap,
        ),
      );
      if (letter === other) lastColumn = j;
    }
    lastRow.set(letter, i);
  }
  return at(a.length, b.length);
}

export function suggest(
  word: string,
  candidates: Iterable<string>,
  display: (candidate: string) => string = (candidate) => candidate,
): string | undefined {
  let best = Infinity;
  let match: string | undefined;
  for (const candidate of new Set(candidates)) {
    const limit = Math.min(
      MAX_DISTANCE,
      Math.floor(Math.max(word.length, candidate.length) / 3),
    );
    if (candidate === word || Math.abs(word.length - candidate.length) > limit)
      continue;
    const score = distance(word, candidate);
    if (score > limit || score > best) continue;
    match = score === best ? undefined : candidate;
    best = score;
  }
  return match === undefined
    ? undefined
    : `did you mean ${JSON.stringify(display(match))}?`;
}
