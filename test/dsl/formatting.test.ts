import { expect, test } from "vitest";
import { parse } from "../../src/dsl/parser.js";
import { print } from "../../src/dsl/print/index.js";

const fmt = (source: string) => print(parse(source));

/** The result, checked to be stable. */
function formatted(source: string): string {
  const once = fmt(source);
  expect(fmt(once)).toBe(once);
  return once;
}

const name = (length: number) => "n".repeat(length);

test("one blank line between declarations of one kind stays", () => {
  expect(formatted("a: A\nb: B\n\nc: C\nplace a above b\n")).toBe(
    "a: A\nb: B\n\nc: C\n\nplace a above b\n",
  );
});

test.each(["\n\n\n\n", "\r\n\r\n", "\n \t \n", "\r\n  \r\n\r\n"])(
  "several blank lines become one: %j",
  (gap) => {
    expect(formatted(`rule r = x${gap}rule s = y`)).toBe(
      "rule r = x\n\nrule s = y\n",
    );
  },
);

test("a blank line beside a comment", () => {
  // After an inline comment it stays. Around a comment line there is one, above.
  expect(formatted("a: A // one\n\nb: B\n// two\n\nc: C\n")).toBe(
    "a: A // one\n\nb: B\n\n// two\nc: C\n",
  );
});

test("blank lines inside blocks still go", () => {
  expect(formatted("entity A {\n\n  x: number\n\n  y: number\n}\n")).toBe(
    "entity A {\n  x: number\n  y: number\n}\n",
  );
});

test("a condition is broken only over 100 characters", () => {
  const rest = "rule r = a and ".length;
  const fits = `rule r = a and ${name(100 - rest)}\n`;
  expect(formatted(fits)).toBe(fits);
  expect(formatted(`rule r = a and ${name(101 - rest)}\n`)).toBe(
    `rule r = a\n  and ${name(101 - rest)}\n`,
  );
  // A short one that the author broke is joined again.
  expect(formatted("rule r = a\n  and b\n")).toBe("rule r = a and b\n");
});

test("characters are counted, not bytes or UTF-16 units", () => {
  const start = 'rule r = a and b == "';
  const fits = start + "🍲".repeat(99 - start.length) + '"\n';
  expect(formatted(fits)).toBe(fits);
  expect(formatted(fits.replace("🍲", "🍲🍲"))).toContain("a\n  and b");
});

test("operators in parentheses, calls, sets and strings stay in their line", () => {
  const [x, y] = [name(40), name(30)];
  expect(
    formatted(
      `rule r = ${x} and (a or ${y}) and f(b and c) and "p and q" == ${y} and {a or b} == s`,
    ),
  ).toBe(
    `rule r = ${x}\n  and (a or ${y})\n  and f(b and c)\n  and "p and q" == ${y}\n  and { a or b } == s\n`,
  );
  const long = `rule r = not (${x} and ${x} and ${x})\n`;
  expect(formatted(long)).toBe(long);
});

test("with both operators the lines start at or, which binds least", () => {
  const [x, y] = [name(45), name(40)];
  expect(formatted(`rule r = ${x} and ${y} or c and d or ${y}`)).toBe(
    `rule r = ${x} and ${y}\n  or c and d\n  or ${y}\n`,
  );
});

test("an or clause that is still too long is broken before its and", () => {
  const [x, y] = [name(45), name(50)];
  const source = `rule r = ${x} // first
    // why
    and ${y} // second
  or c and d // third
  // or else
  or ${x} // fourth
    and ${y} // fifth
`;
  expect(formatted(source)).toBe(source);
});

test("all five places break relative to their own line", () => {
  const [x, y] = [name(60), name(50)];
  const source = `
define d(a: A) = ${x} and ${y}
op go(a: A) {
  requires ${x} or ${y}
  outcome yes when ${x} and ${y} {
    effect a.x := ${x} and ${y}
  }
  outcome no when ${x} and ${y}
}
scenario "s" {
  step "go": go(${x} and ${y})
  end "done" {
    ${x} and ${y}
    b
  }
}`;
  expect(formatted(source)).toBe(`define d(a: A) = ${x}
  and ${y}

op go(a: A) {
  requires ${x}
    or ${y}
  outcome yes when ${x}
    and ${y} {
    effect a.x := ${x} and ${y}
  }
  outcome no when ${x}
    and ${y}
}

scenario "s" {
  step "go": go(${x} and ${y})
  end "done" {
    ${x}
      and ${y}
    b
  }
}
`);
});

test("the opening brace of an outcome counts", () => {
  const long = name(100 - "  outcome o when a and ".length);
  const alone = `op f() {\n  outcome o when a and ${long}\n}\n`;
  expect(formatted(alone)).toBe(alone);
  const block = `op f() {\n  outcome o when a and ${long} {\n    effect a := 1\n  }\n}`;
  expect(formatted(block)).toContain(`a\n    and ${long} {\n    effect`);
});

test("a condition kept apart by parentheses breaks inside them", () => {
  const [x, y] = [name(60), name(50)];
  expect(
    formatted(`scenario "s" { end "e" { (${x} and ${y}) (-a) < b } }`),
  ).toBe(
    `scenario "s" {\n  end "e" {\n    (${x}\n      and ${y})\n    (-a < b)\n  }\n}\n`,
  );
});

test("comments stay with their line of a broken condition", () => {
  const [x, y] = [name(60), name(50)];
  const source = `// before
rule r = ${x} // first
  // why
  and ${y} // second
  and z // third
rule s = z
`;
  expect(formatted(source)).toBe(source);
});

test("a comment does not make a condition long", () => {
  const source = `rule r = a and b // ${name(100)}\n`;
  expect(formatted(source)).toBe(source);
});

test("comments of a joined condition stay with it", () => {
  expect(formatted("rule r = a // one\n  and b // two\nrule s = c\n")).toBe(
    "// one\nrule r = a and b // two\nrule s = c\n",
  );
});

test("the text of an expression does not depend on the layout", () => {
  const text = (source: string) => parse(source).rules![0]!.body.text;
  expect(text("rule r = (a or b)\n  and not( c // why\n or 1.50<d )")).toBe(
    "(a or b) and not (c or 1.5 < d)",
  );
});

test("a comment inside show is kept", () => {
  expect(formatted('scenario "s" {\n  show a.x, // why\n    b.y\n}\n')).toBe(
    'scenario "s" {\n  show a.x, b.y // why\n}\n',
  );
});

test("indentation never enters a string", () => {
  const source = 'scenario "s" {\n  step "a\u2028b": go()\n}\n';
  expect(formatted(source)).toBe(source);
});
