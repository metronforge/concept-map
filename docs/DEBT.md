# Open implementation debt

These exceptions do not waive the [invariants](ARCHITECTURE.md#6-invariants).

- D2. `pagehide` writes player state directly, bypassing `reduce` (I2).
- D3. Flow identity, log, playback and `startFlow` decisions live in the facade. Moving them into the model and measuring the tradeoff remain open.
- D4. Ports share files with adapters. `Geometry.textBox` takes an SVG element.
- D5. Player commands use indices and IDs remain unbranded strings.
- D7. Layout validates references, but structural parsing alone cannot protect direct
  player input. Dangling references break I3 and I6. Missing hop nodes or named
  edges throw, a missing hop step becomes −1 and current can be unrevealed (I5).
- D9. Initial semantic agreement does not give literal DOM equality (I8).
  Marker IDs and measured fitting can differ.
- D10. Renderers derive initial state and resolve positions.
- D11. Core immutability relies on discipline. Nested arrays can alias inputs.
- D12. The facade creates concrete `SvgDom` and `PanelDom` adapters.
- D13. Legacy size and complexity exceptions cannot grow (see
  [measured ceilings](complexity-exceptions.json)).
- Nested concept maps and composite states are still open in [#168](https://github.com/metronforge/concept-map/issues/168).
