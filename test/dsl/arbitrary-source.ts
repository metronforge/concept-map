import * as fc from "fast-check";
import { lex } from "../../src/dsl/parser/tokens.js";
import { print } from "../../src/dsl/print/index.js";
import { fileAst } from "./arbitrary.js";

/** Every gap keeps neighbouring tokens apart. `#` becomes a unique number. */
const gap = fc.constantFrom(
  "\n",
  "\n\n",
  "\n \t\n\n",
  "\r\n\r\n",
  " // on the line and #\n",
  " // on the line or #\r\n\r\n",
  "\n// above #\n",
  "\n\n// apart #\n\n",
  "\n// first #\n// second #\n",
);
const edit = fc.record({
  // Declarations and conditions start a line, so aim at line starts too.
  where: fc.constantFrom("token", "line", "declaration", "operator"),
  at: fc.nat(10_000),
  gap,
});
export const edits = fc.array(edit, { maxLength: 16 });
type Edits = typeof edits extends fc.Arbitrary<infer T> ? T : never;

/** Write the same tokens with other line breaks, blank lines and comments. */
export function relayout(source: string, changes: Edits): string {
  const { tokens } = lex(source);
  const all = tokens.map((_, i) => i);
  const line = all.filter(
    (i) => tokens[i]!.startLine !== tokens[i - 1]?.startLine,
  );
  const places = {
    token: all,
    line,
    declaration: line.filter((i) => tokens[i]!.startColumn === 1),
    operator: all.filter((i) => ["and", "or"].includes(tokens[i]!.kind)),
  };
  const gaps = new Map<number, string>();
  for (const { where, at, gap } of changes) {
    const choices = places[where].length ? places[where] : all;
    if (choices.length) gaps.set(choices[at % choices.length]!, gap);
  }
  let comment = 0;
  let end = 0;
  const text = tokens.map(({ image, startOffset }, i) => {
    const before = gaps.get(i) ?? source.slice(end, startOffset);
    end = startOffset + image.length;
    return before.replace(/#/g, () => String(comment++)) + image;
  });
  return text.join("") + "\n";
}

/** Source text of random programs, laid out by nobody's rules. */
export const sourceText = fc
  .tuple(fileAst, edits)
  .map(([ast, changes]) => relayout(print(ast), changes));
