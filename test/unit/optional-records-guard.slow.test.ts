import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import ts from "typescript";

function files(path: string): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const name = `${path}/${entry.name}`;
    return entry.isDirectory()
      ? files(name)
      : name.endsWith(".ts")
        ? [name]
        : [];
  });
}

// These records can omit an otherwise valid ID. Complete records populated by
// layout stages (measurement!.labels) and validated reference targets differ.
test("optional ID-indexed reads in model and layout require an own-key guard", () => {
  const unguarded: string[] = [];
  for (const file of [...files("src/model"), ...files("src/layout")]) {
    const ast = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node: ts.Node) {
      if (ts.isElementAccessExpression(node)) {
        const record = node.expression.getText(ast).replaceAll("?.", ".");
        const optional =
          record.endsWith(".nodeLabels") ||
          record.endsWith(".measurement.labels") ||
          (file.endsWith("/channel-input.ts") && record === "sides");
        if (optional) {
          const guard = `Object.hasOwn(${record},${node.argumentExpression.getText(ast)})`;
          let parent: ts.Node = node;
          while (parent.parent && !ts.isStatement(parent)) {
            if (
              ts.isConditionalExpression(parent.parent) &&
              parent.parent.whenTrue === parent &&
              parent.parent.condition
                .getText(ast)
                .replace(/\s/g, "")
                .includes(guard)
            )
              break;
            parent = parent.parent;
          }
          if (!parent.parent || !ts.isConditionalExpression(parent.parent))
            unguarded.push(
              `${file}:${ast.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
            );
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  expect(unguarded).toEqual([]);
});
