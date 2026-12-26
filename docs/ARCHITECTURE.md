# Architecture of `@metronforge/concept-map`

See the [decisions](adr/) for alternatives. Each rule needs a decision or a CI check.

## 1. Language

Use one term in code, DOM, CSS and docs. Add new terms here in the same change.

- **Scenario**: one story. A **step** is one entry in it.
- **Mode**: `step` (step by step) or `all` (whole map). A **hop** moves the
  token along an edge or jumps to a node. Its **hop step** is the highlighted list entry.
- **Revealed** objects have appeared by this step. Others can appear as ghosts.
  **Current** nodes and edges belong to this step. Reserve **focus** for keyboard focus.
- A **frame model** (`Frame`) describes the display for one player state.
- **source map** — format-3 meaning without geometry; see [FORMAT.md](FORMAT.md).
- **layer** — a map-declared identifier and label, styled by the host.
- **core** — `schema`, `model`, `render`, `layout`: functions over data, with no DOM.
  Decisions are pure; layout receives an engine through its port.
- **shell** — `dom` and `element`: browser reads, writes and lifecycle.
- **port** — an interface the shell needs from the outside world
  (`Animator`, `Geometry`).
- **adapter** — an implementation of a port: a browser class or a layout engine adapter.
- **figure** — the complete map markup: diagram, scenario and mode controls,
  explanation, log and embedded map data, produced by `renderFigure`.
- **mount** — attach a player to a host: hydrate matching figure markup or
  render a new figure, then connect browser interaction (`./dom`).
- **hydrate** — keep an existing figure whose embedded map data matches the
  requested map and attach interaction to it.
- **element** — the `<concept-map>` custom element, registered by `./element`;
  it reads inputs and manages a player's browser lifecycle.
- **layout engine** — an implementation of `LayoutEngine` that places a graph's
  nodes and routes its edges, supplied to `layout()` through an adapter.
- **layout level** — `source` (meaning without geometry) or `resolved` (meaning
  with geometry). The schema module selects the level from geometry presence;
  selection is not validation of the geometry.

## 2. Contexts

Hosts resolve their own domain references before playback. The library accepts
source and resolved maps. Only resolved maps play. Core data travels as plain
JSON from server to browser. Hosts can specialise the `text`, `source` and
`deeper` leaves of the structural schema factories.

## 3. Modules and the dependency rule

Keep imports acyclic (ADR 0003, dependency-cruiser). The core compiles without
DOM types (`tsconfig.core.json`). Keep optional code out of unrelated entries.

- `schema` owns validation, types and level selection. Zod is a peer.
- `model` uses schema types and pure path syntax. `render` uses schema and
  model to turn frames into strings and decide whether markup can be reused.
- `.` exports core only. `./dom` adds the shell and mount. It must never
  import `./element`, even for types. The latter registers the custom element.
- `layout` depends only on schema within the library. Only its dagre and ELK
  adapters import optional engines. Only `element/layout` loads the layout
  facade and selected engine dynamically for built-in source resolution.
- `dom/refine` may use only the pure refinement, report, label-check,
  hard-check and presentation stages at runtime. Neither mounting a resolved
  map nor playback loads an engine or solver.
- Keep `color` and `trace` independent. No other module imports either.
  Trace may import types from elsewhere in the library.

## 4. Where objects, where functions (ADR 0001)

Treat maps, player state, frames and flow plans as immutable values. Keep
`reduce`, `derive`, `planFlow` and renderers pure. Choose inputs in `model/input`
before parsing and decide reuse in `render/hydration`. Never parse discarded inputs.
Use schema-created branded IDs at domain boundaries (see D5).
Keep `MapPlayer` to wiring events, actions, state, frames and adapters.
Inject substitutable, consumer-specific ports without DOM types. End the
lifecycle with `destroy()`. See §7 for exceptions.

## 5. Contracts

### Stability policy for 1.x

Breaking a documented stable contract requires a major release.
This covers package paths, exports, types, options and defaults, element
attributes, properties and events, [DOM hooks](DOM.md) and [host CSS inputs](CSS.md).
Compatible additions, including new classes and colour properties, can ship in minor releases.
The [map format](FORMAT.md) has its own version. API reports record exports for review.
Internal modules, private markup, library-written style values, exact drawing
coordinates and explicitly experimental APIs may change within 1.x.
The schema factories `mapSchema` and `sourceMapSchema` are experimental.
The functions and types of `./dsl` are experimental. The process language and its command are preparing for stability ([ADR 0042](adr/0042-language-stability.md)).

### Player interaction

- Use `reduce` for actions. Clamp finite integer indices and reject invalid actions
  before mutation. Changing scenario starts at step zero in the same mode.
  Switching mode retains the selection. In step mode handle Left and Right
  on the root as Back and Next, preventing default except in inputs, text
  areas and selects. Disable navigation at the ends.
- Mark scenario and mode with `aria-pressed` and the active segment with
  `aria-current="step"`. When panel replacement removes focus, restore it by
  control role or segment index without scrolling. For unavailable or disabled
  controls use the current step, then the root.
- Hover and focus on concepts highlight nodes until leave or blur. Activation
  selects the concept's scenario (fallback: map default, then first scenario)
  and step in step mode. Focus the segment without scrolling, then scroll the
  figure into view smoothly unless motion is reduced.
- Bubble `mapchange` with the new state only when scenario, step or mode
  changes. Use the existing status region for the view, count, title and
  changed variables. A whole-map hop replaces the announcement only when
  variables change. Do not make the variable table live.
- Replay in whole-map mode restarts the flow. Cancel stale callbacks when
  stopping. Use the explicit reduced-motion option or the owning window's
  preference at construction. Under reduced motion show the final visits,
  failures, trails, log and variable values immediately without a timed plan.
- On `pagehide` stop playback and reset scenario and step to zero, retaining
  mode. On a persisted `pageshow` dispatch `reset`.

## 6. Invariants

Test each as a named property. Keep counterexamples visible (§7).

| #   | Invariant                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I1  | `reduce` is total and closed: for any valid map, state and action, the result is a valid state of that map                                                                                                         |
| I2  | `reduce` is the only writer: after any sequence of UI events the state equals the fold of the corresponding actions                                                                                                |
| I3  | `derive` is deterministic and refers only to ids that exist in the map                                                                                                                                             |
| I4  | In `step` mode, revealed grows with the step: revealed(i) ⊆ revealed(i+1)                                                                                                                                          |
| I5  | current ⊆ revealed                                                                                                                                                                                                 |
| I6  | Every hop of `planFlow` names an existing node and hop step, and an existing edge if supplied. Under reduced motion nothing is timed: the player does not use a plan, it shows the result of `reducedFlow` at once |
| I7  | Renderers escape: no text of the map reaches the output as markup                                                                                                                                                  |
| I8  | Server and browser agree: `renderSvg(map)` equals what the adapters show for the initial state                                                                                                                     |
| I9  | After `destroy()` the player holds no listener, observer or animation.                                                                                                                                             |
| I10 | Layout is deterministic for equal inputs. Exercise both engines with generated graphs.                                                                                                                             |

Mutation thresholds for model and render can only rise (ADR 0008).

### Layout contracts

[ADR 0025](adr/0025-layout-pipeline.md) specifies I11–I18 and the stages.
Validate semantic references before measurement or placement. Bridge custom
engines through `LayoutEngine`. Distinguish refusal, failure and rejected results.
Verify required constraints independently, including lane order and containment.
Direction is preferred. Capability alone proves nothing.

[ADR 0034](adr/0034-one-placement-component.md) specifies one placement state
per axis and branch in `src/layout/math`. Translate hints into rows. Keep
source meaning, adopted measurements, policy and publication in layout.
See [placement mathematics](adr/0035-placement-mathematics.md) and
[drawing order](adr/0036-one-order-on-drawings.md).
A compact candidate need not be unique ([ADR 0027](adr/0027-two-sided-relation-bounds.md)).
Keep checked source and grid contradictions distinct from branch failure,
undecided search and routing failure. [Drawing checks](LAYOUT.md#check-a-drawing)
judge geometry independently of certificates and saved measurements.

Presentation owns display variants. Browser code measures and wraps text.
The core positions labels and numbers. Report after refinement to choose
drawing or panel labels. Adopt changed inputs only in a new measured revision.
Check local geometry changes without moving hand placement. See the
[browser view](placement-architecture/browser-views.md) and
[transformation classes](placement-architecture/responsive-geometry.md#transformation-classification).

## 7. Open exceptions

[Current debt](DEBT.md) records exceptions without waiving the rules.

## 8. Budgets

- Check gzip limits per consumer in `.size-limit.js`, including Zod for validation.
  Base increases on measured size with at most 1 kB or 3% extra, whichever is smaller.
- No `any`, default exports, enums or core classes except the boundary errors
  in `layout/errors.ts`, `layout/stated-errors.ts` and `color/errors.ts`.
- Justify any source file over 200 lines or function over 40 in the pull request.
  Respect the measured ceilings on existing exceptions.
