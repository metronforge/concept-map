# Roadmap

What the library is for: **animation that makes abstract ideas easier to
grasp** — processes, protocols, state machines and algorithms, which are
dynamic by nature. A map shows the structure; scenarios replay one run of
it step by step; the flow token shows the motion.

Done versions are in [CHANGELOG.md](../CHANGELOG.md). Items below are
candidates; each gets an ADR before work starts.

## Next in 1.2

- The process DSL shows variables, kinds with icons and the moving dot
  ([#523](https://github.com/metronforge/concept-map/issues/523)).

## Later

- Arrow colours by meaning ([#519](https://github.com/metronforge/concept-map/issues/519)).
- SVG and PNG images as node icons ([#477](https://github.com/metronforge/concept-map/issues/477)).
- **Nesting** ([ADR 0020](adr/0020-node-shapes-and-nesting.md)): composite states laid out inside their parent.
- How hosts load and bundle a layout engine (CDN, bundler, worker,
  build-time layout), with an example for each.
- [Open implementation debt](DEBT.md).
- Parallel regions and history states in state machines.
- A second renderer, "scene", for algorithms over arrays and other data
  layouts (sorting, two pointers), driven by the same player: steps and
  scenarios stay, the picture changes.
