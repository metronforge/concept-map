# Roadmap

What the library is for: **animation that makes abstract ideas easier to
grasp** — processes, protocols, state machines and algorithms, which are
dynamic by nature. A map shows the structure; scenarios replay one run of
it step by step; the flow token shows the motion.

Done versions are in [CHANGELOG.md](../CHANGELOG.md). Items below are
candidates; each gets an ADR before work starts.

## Next

- 0.9.0: line jumps where arrows cross, and drawing quality.
- 0.9.1 fixes; 0.9.2-0.9.3 exact solver statuses and checks; 0.9.4 state
  panel and lane swatches; 0.9.5 narrow layout for host-laid-out maps.
- 1.0: the process DSL joins as `./dsl`; API and formats frozen; book moves.

## Algorithms and state machines

- **State panel** ([ADR 0018](adr/0018-state-panel.md), 0.9.4): variable
  values for every flow hop, changes highlighted.
- **Trace from execution** ([ADR 0019](adr/0019-trace-from-execution.md)):
  run a real implementation with trace points and build scenarios from the
  record, so the animation cannot disagree with the code (1.0, with the DSL).
- **Node shapes and nesting** ([ADR 0020](adr/0020-node-shapes-and-nesting.md)):
  initial / final / choice pseudostates; composite states laid out inside
  their parent.

## Later

- How hosts load and bundle a layout engine (CDN, bundler, worker,
  build-time layout), with an example for each.
- Stage B debt that remains (ARCHITECTURE §7, DEBT.md).
- Parallel regions and history states in state machines.
- A second renderer, "scene", for algorithms over arrays and other data
  layouts (sorting, two pointers), driven by the same player: steps and
  scenarios stay, the picture changes. Not before 1.0.
