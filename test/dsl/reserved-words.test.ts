import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { diagnosticDetails, isDslError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { parse } from "../../src/dsl/parser.js";
import { lex } from "../../src/dsl/parser/tokens.js";
import { programFromSource } from "../../src/dsl/program.js";

const later = ["every", "some", "old", "implies", "if", "then", "else"];

/** Every place where a name can stand, marked with `@`. */
const places = [
  "value @ = a | b",
  "value V = @ | b",
  "value V = a | @",
  "entity @ {}",
  "entity A { @: number }",
  "entity A { x: number @: number }",
  "entity A { x: @ }",
  "entity A { x: set of @ }",
  "define @() = true",
  "define f(@: A) = true",
  "define f(a: A, @: A) = true",
  "define f(a: @) = true",
  "op @()",
  "op f(@: A)",
  "op f(a: @)",
  "op f() by @: A",
  "op f() by a: @",
  "op f() { requires @ }",
  "op f() { effect @.x := 1 }",
  "op f() { effect a.@ := 1 }",
  "op f() { effect a.x := 1 @.x := 1 }",
  "op f() { outcome @ }",
  "op f() { outcome @ when true { effect a.x := 1 } }",
  "op f() { outcome a when @ }",
  "@: A",
  "entity A {}\n@: A",
  "a: @",
  "rule @ = true",
  "rule a = true\nrule @ = true",
  'look @ color "red"',
  "look @ icon browser",
  "look A icon @",
  "look A shape @",
  "look A icon browser shape @",
  'icon @ "M0 0"',
  'arrow @ "Go"',
  'arrow @ outcome a "Go"',
  'arrow f outcome @ "Go"',
  'arrow f "Go" line @',
  "place @ above a",
  "place a above @",
  "rule a = @",
  "rule a = @ == 1",
  "rule a = b == @",
  "rule a = b and @",
  "rule a = not @",
  "rule a = (@)",
  "rule a = b in { @, c }",
  "rule a = @.b",
  "rule a = b.@",
  "rule a = b.@.c",
  "rule a = @(b)",
  "rule a = f(@)",
  "rule a = f(@(b))",
  'scenario "S" { view @ }',
  'scenario "S" { view states @ }',
  'scenario "S" { view states a @ }',
  'scenario "S" { show @.x }',
  'scenario "S" { show a.@ }',
  'scenario "S" { show a.x, @.x }',
  'scenario "S" { start { @.x = 1 } }',
  'scenario "S" { start { a.@ = 1 } }',
  'scenario "S" { start { a.x = @ } }',
  'scenario "S" { start { a.x = 1 @.x = 1 } }',
  'scenario "S" { step "A": @() }',
  'scenario "S" { step "A": f(@) }',
  'scenario "S" { step "A": f() by @ }',
  'scenario "S" { step "A": f() outcome @ }',
  'scenario "S" { parallel { lane @ {} } }',
  'scenario "S" { end "D" { @ } }',
  'scenario "S" { end "D" { a @ } }',
];

function rejection(source: string) {
  try {
    parse(source, "a.cmp");
  } catch (error) {
    if (!isDslError(error)) throw error;
    const { message, code, fix } = error;
    return { message, code, fix, end: diagnosticDetails(error).end };
  }
}

/** What an author sees when `word` takes the place of `@`. */
function reservedAt(place: string, word: string) {
  const lines = place.slice(0, place.indexOf("@")).split("\n");
  const line = lines.length;
  const column = lines.at(-1)!.length + 1;
  return {
    message: `a.cmp:${line}:${column}: "${word}" is a reserved word`,
    code: "reserved-word",
    fix: "choose another name",
    end: { file: "a.cmp", line, column: column + word.length },
  };
}

test.each([...later, "value"])('"%s" cannot name anything', (word) => {
  for (const place of places)
    expect(rejection(place.replace("@", word)), place).toEqual(
      reservedAt(place, word),
    );
});

test("a missing name is not blamed on the word after it", () => {
  for (const source of ['arrow outcome a "Go"', "rule\nentity A {}"])
    expect(rejection(source)?.code, source).toBe("unexpected-token");
});

test("count, sum and all stay ordinary names", () => {
  const program = programFromSource(`
value Scope = all | sum | count
entity Cart { count: number = 1 sum: number = 2 all: boolean = true scope: Scope = all }
define count(all: Cart) = all.count
define total(sum: Cart) = count(sum) + sum.sum
op all(count: Cart) { outcome sum { effect count.count := count.count + 1 } }
sum: Cart
rule all = sum.all
scenario "Add" {
  step "Add one": all(sum) outcome sum
  end "Added" { total(sum) == 4 }
}`);
  expect(runAll(program)[0]?.end).toBe("Added");
});

test("reserved words stay allowed in text, comments and longer names", () => {
  const words = later.join(" ");
  const longer = ["everyone", "something", "older", "iffy", "else_", "If"];
  const properties = longer.map((name) => `${name}: boolean = true`).join(" ");
  const program = programFromSource(`// ${words}
entity Box { ${properties} }
op keep(box: Box) details "${words}" { requires box.iffy and box.older }
box: Box "${words}"
scenario "${words}" {
  step "${words}": keep(box) note "${words}"
  end "${words}" { box.everyone }
}`);
  expect(runAll(program)[0]?.end).toBe(words);
});

test("the guide lists the reserved words and the editor colours them", () => {
  const guide = readFileSync("docs/AUTHORING.md", "utf8");
  const section = /## Reserved words\n([\s\S]*?)\n## /.exec(guide)![1]!;
  const listed = [...section.matchAll(/`([a-z]+)`/g)].map(([, word]) => word!);
  expect(listed).toEqual(expect.arrayContaining(later));
  const { repository } = JSON.parse(
    readFileSync("editors/vscode/syntaxes/cmp.tmLanguage.json", "utf8"),
  );
  const colours: RegExp[] = [
    ...repository.keyword.patterns,
    repository.constant,
  ].map(({ match }: { match: string }) => new RegExp(match));
  for (const word of listed) {
    expect(lex(word).tokens[0]?.kind, word).toBe(word);
    if (!["value", "entity", "define", "op"].includes(word))
      expect(
        colours.some((colour) => colour.exec(word)?.[0] === word),
        word,
      ).toBe(true);
  }
});
