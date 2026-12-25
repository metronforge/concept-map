# Roadmap

What the library is for: **animation that makes abstract ideas easier to
grasp** — processes, protocols, state machines and algorithms, which are
dynamic by nature. A map shows the structure; scenarios replay one run of
it step by step; the flow token shows the motion.

Done versions are in [CHANGELOG.md](../CHANGELOG.md). Items below are
candidates; each gets an ADR before work starts.

## Next in 1.3

- Keep the moving dot in view ([#531](https://github.com/metronforge/concept-map/issues/531)).
- Centre scaled node labels ([#526](https://github.com/metronforge/concept-map/issues/526)).
- Arrow kinds ([#519](https://github.com/metronforge/concept-map/issues/519)).

## Later

- Arrow-kind legend ([#533](https://github.com/metronforge/concept-map/issues/533)).
- 1.4 SVG and PNG icons ([#477](https://github.com/metronforge/concept-map/issues/477)).
- 1.5 Stricter drawing checks ([#461](https://github.com/metronforge/concept-map/issues/461), [#468](https://github.com/metronforge/concept-map/issues/468), [#469](https://github.com/metronforge/concept-map/issues/469), [#471](https://github.com/metronforge/concept-map/issues/471)).
- 1.6 Own DSL parser ([#524](https://github.com/metronforge/concept-map/issues/524)).
- 1.7 Placement by hints and sketches ([#368](https://github.com/metronforge/concept-map/issues/368), [#372](https://github.com/metronforge/concept-map/issues/372), [#379](https://github.com/metronforge/concept-map/issues/379)).
- **Nesting** ([ADR 0020](adr/0020-node-shapes-and-nesting.md)): composite states laid out inside their parent.
- How hosts load and bundle a layout engine (CDN, bundler, worker,
  build-time layout), with an example for each.
- [Open implementation debt](DEBT.md).
- Parallel regions and history states in state machines.
- A second renderer, "scene", for algorithms over arrays and other data
  layouts (sorting, two pointers), driven by the same player: steps and
  scenarios stay, the picture changes.
