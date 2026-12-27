export const declarations = `
entity Call { approved: boolean = false done: boolean = false }
entity Agent { owner: Call? }
deleteCall: Call
refused: Agent
op run(call: Call) by a: Agent {
  requires call.approved and call.done == false
  outcome refused when a.owner != none { effect call.done := true }
  outcome normal when a.owner == none { effect call.done := true }
}
arrow run "Call" line solid
arrow run outcome refused "Named refusal" line dotted
`;

export function source(view = "interaction", extras = ""): string {
  return (
    declarations +
    `
scenario "Call" {
  view ${view}
  step "Denied": run(deleteCall) by refused refused ${extras}
  end "Unchanged" { not deleteCall.approved and not deleteCall.done }
}
`
  );
}
