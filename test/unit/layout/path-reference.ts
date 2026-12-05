// A test-only SVG grammar reader. Numbers are read character by character,
// without the production scanner, regular expressions, or command table.
interface Segment {
  command: string;
  values: number[];
}

const signatures: Record<string, string> = {
  M: "nn",
  L: "nn",
  H: "n",
  V: "n",
  C: "nnnnnn",
  S: "nnnn",
  Q: "nnnn",
  T: "nn",
  A: "nnnffnn",
  Z: "",
};

export function referencePath(input: string): Segment[] {
  let at = 0;
  const result: Segment[] = [];
  const digit = () => at < input.length && input[at] >= "0" && input[at] <= "9";
  const whitespace = () => {
    while (at < input.length && " \t\r\n".includes(input[at])) at++;
  };
  const fail = (): never => {
    throw new Error("Invalid reference path");
  };
  const digits = () => {
    const start = at;
    while (digit()) at++;
    return at - start;
  };
  const number = () => {
    const start = at;
    if (input[at] === "+" || input[at] === "-") at++;
    let count = digits();
    if (input[at] === ".") {
      at++;
      count += digits();
    }
    if (count === 0) fail();
    if (input[at] === "e" || input[at] === "E") {
      at++;
      if (input[at] === "+" || input[at] === "-") at++;
      if (digits() === 0) fail();
    }
    return Number(input.slice(start, at));
  };
  whitespace();
  while (at < input.length) {
    const command = input[at++];
    const upper = command.toUpperCase();
    const signature = signatures[upper];
    if (signature === undefined) fail();
    if (result.length === 0 && upper !== "M") fail();
    whitespace();
    if (upper === "Z") {
      result.push({ command, values: [] });
      continue;
    }
    let group = 0;
    for (;;) {
      const values: number[] = [];
      for (const kind of signature) {
        if (values.length) {
          whitespace();
          if (input[at] === ",") {
            at++;
            whitespace();
          }
        }
        if (kind === "f") {
          if (input[at] !== "0" && input[at] !== "1") fail();
          values.push(Number(input[at++]));
        } else values.push(number());
      }
      let emitted = command;
      if (upper === "M" && group > 0) emitted = command === "M" ? "L" : "l";
      result.push({ command: emitted, values });
      group++;
      whitespace();
      if (input[at] === ",") {
        at++;
        whitespace();
        continue;
      }
      if (
        at === input.length ||
        Object.hasOwn(signatures, input[at].toUpperCase())
      )
        break;
      // Anything else must begin another complete argument group, or fail.
    }
  }
  if (!result.length) fail();
  return result;
}
