# Roadmap

What the library is for: **animation that makes abstract ideas easier to
grasp** — processes, protocols, state machines and algorithms, which are
dynamic by nature. A map shows the structure; scenarios replay one run of
it step by step; the flow token shows the motion.

Done versions are in [CHANGELOG.md](../CHANGELOG.md). Items below are
candidates; each gets an ADR before work starts.

## Next in 1.1

- Give node kinds colours and icons ([#476](https://github.com/metronforge/concept-map/issues/476)),
  including SVG and PNG images ([#477](https://github.com/metronforge/concept-map/issues/477)).
- Add the process DSL as `./dsl` ([#463](https://github.com/metronforge/concept-map/issues/463)).

## Later

- **Node shapes and nesting** ([ADR 0020](adr/0020-node-shapes-and-nesting.md)):
  initial / final / choice pseudostates; composite states laid out inside
  their parent.
- How hosts load and bundle a layout engine (CDN, bundler, worker,
  build-time layout), with an example for each.
- Stage B debt that remains (ARCHITECTURE §7, DEBT.md).
- Parallel regions and history states in state machines.
- A second renderer, "scene", for algorithms over arrays and other data
  layouts (sorting, two pointers), driven by the same player: steps and
  scenarios stay, the picture changes.
