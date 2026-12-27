import type { ScenarioDecl, ScenarioItem, Step } from "../ast.js";
import { position } from "../parser/comments.js";
import { args, conditions, decimal, expression, quote } from "./expressions.js";
import { block, line, stepLines } from "./layout.js";

function step(s: Step, indent: number): string {
  const attributes: string[] = [];
  if (s.by) attributes.push("by " + s.by);
  if (s.outcome) attributes.push("outcome " + s.outcome);
  if (s.refused) attributes.push("refused");
  if (s.actual !== undefined) attributes.push("actual " + quote(s.actual));
  if (s.note !== undefined) attributes.push("note " + quote(s.note));
  if (s.after) attributes.push("after " + s.after.map(quote).join(", "));

  return stepLines(
    s.span,
    `step ${quote(s.label)}: ${s.op}(${args(s.args)})`,
    attributes,
    indent,
  );
}

function items(list: readonly ScenarioItem[], indent: number): string[] {
  return list.map((item) => {
    switch (item.kind) {
      case "step":
        return step(item, indent);
      case "repeat":
        return block(
          item.span,
          "repeat " + decimal(item.times),
          items(item.items, indent + 2),
        );
      case "parallel":
        return block(
          item.span,
          "parallel",
          item.lanes.map((lane) =>
            block(
              lane.span,
              "lane " + lane.actor,
              items(lane.items, indent + 4),
            ),
          ),
        );
    }
  });
}

export function scenario(s: ScenarioDecl): string {
  const body: string[] = [];
  if (s.view)
    body.push(line(s, ["view", s.view, ...(s.viewOf ?? [])].join(" ")));
  if (s.show)
    body.push(
      line(
        s.show,
        "show " + (s.show.map((p) => p.names.join(".")).join(", ") || "none"),
      ),
    );
  if (s.start.length || position(s.start)) {
    const start = s.start.map((a) =>
      line(a.span, a.target.join(".") + " = " + expression(a.value)),
    );
    body.push(block(s.start, "start", start));
  }
  body.push(...items(s.items, 2));
  for (const end of s.ends) {
    const checks = conditions(end.conditions).map((text, i) =>
      line(end.conditions[i]!, text, 4),
    );
    body.push(block(end.span, "end " + quote(end.label), checks));
  }
  return block(s.span, "scenario " + quote(s.name), body);
}
