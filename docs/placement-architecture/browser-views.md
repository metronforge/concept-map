# Embedded browser components and interactions

## Current dependencies and composition

The diagram is an import view of the reviewed source. Solid arrows labeled
`value` are static runtime-value imports. Dotted arrows explicitly label
type-only imports or dynamic imports. This view does not encode runtime
calls, publication or data flow. The sequence views below use arrows for
runtime calls and labeled returns for data transfer. Adapter implementation
means conformity to a port type, not reverse import or ownership.
Authority and publication are stated in the ownership tables and the
publication steps below.

```mermaid
flowchart TD
  Root["Package root: schema, model, render"]
  Element["./element registration and lifecycle"]
  Input["element/input"]
  Load["element/layout"]
  Mount["./dom mount and MapPlayer"]
  Narrow["dom/narrowLayout callback holder"]
  Fit["dom/refine and browser geometry"]
  Pure["Pure drawing refinement / checks / presentation"]
  Browser["./layout/browser: DOM measurer"]
  Types["Layout measurement types"]
  Entry["./layout facade"]
  Chosen["./layout/dagre OR ./layout/elk"]
  Engine["Selected optional engine dependency"]
  Element -->|value| Input
  Element -->|value| Mount
  Input -->|value| Load
  Load -.->|dynamic: source resolution only| Entry
  Load -.->|dynamic: selected engine only| Chosen
  Chosen -->|value: provider implementation| Engine
  Mount -->|value| Root
  Mount -->|value| Narrow
  Mount -->|value| Fit
  Fit -->|value: named pure stages| Pure
  Fit -->|value: observation adapter| Browser
  Browser -.->|type only| Types
  Entry -->|value: public helpers and checks| Pure
```

Grouping the package root and DOM entry nodes shows permitted entry
surfaces, not a claim that a module imports an entire barrel. For example,
mount uses rendering and schema modules, and the player uses frame/state
modules directly. Dagre and ELK implement the existing proposal interface
through separate adapters. The browser measurer implements the measurement
contract and returns data only. A host can compose `layout()` directly
with a provider or supply a custom element `layout` callback. The element's
built-in source branch is the packaged composition site. The DOM player
owns the width-request callback lifecycle, with no static dependency on
the element, a layout entry or engine provider.

In the proposed target, preserve these loading and adapter boundaries.
The layout facade can dispatch eligible exact work through the
[separate mathematical entry](https://github.com/metronforge/concept-map/blob/022bff7/docs/placement-architecture/views.md#component-and-dependency-view).
Its dispatcher and [verifier](https://github.com/metronforge/concept-map/blob/022bff7/docs/placement-architecture/views.md#composition-and-verifier-views)
are independent of providers and DOM. Pure drawing code may use shared
occupied-extent semantics but its transitive closure must not reach exact
execution or engines. A suggested module ownership rule cannot make an
existing allowed pure call into forbidden business logic merely because
the component is under `src/layout/`.

## Source resolution and pre-resolved mount

```mermaid
sequenceDiagram
    participant H as Host
    participant E as Element and input resolver
    participant L as Layout application
    participant P as DOM mount and player
    H->>E: authored source or resolved map plus active request
    alt Built-in source resolution
        E->>E: parse; dynamically load layout and selected engine
        E->>L: source and proposal provider
        L-->>E: resolved map for this layout attempt
        E->>P: active result and width callback capturing source and engine
    else Host source resolver
        E->>H: call supplied resolver
        H-->>E: candidate resolved data
        E->>P: parse and mount active result
    else Already resolved or authored geometry
        E->>P: parse and mount without layout provider invocation
    end
    Note over E,P: Current mount requires live element request; rendering conveys no math receipt
```

The resolved path may hydrate existing markup. Registration and resolved
mount do not need engine imports. The host-resolver path currently does
not synthesize the built-in narrow callback. A resolved or authored map
preserves its source coordinates; the player can still refine local
readability or use the panel under current policy.

## Browser measurement and local refinement

```mermaid
sequenceDiagram
    participant H as Browser font / resize observers
    participant P as Current MapPlayer
    participant M as Browser geometry and text measurers
    participant R as Pure drawing stages
    H->>P: initial fit, font ready/loading or container change
    P->>M: measure active drawing, font and viewport
    M-->>P: observed extents and width
    P->>R: refine annotations and check relevant contacts at fixed geometry
    R-->>P: refined candidate and scoped drawing-check inputs/results
    P->>R: choose wide, qualified narrow or panel per existing policy
    P->>P: restore selected probe geometry and apply frame
    Note over P,R: Local display authority only; preserve original model claims at original scope
```

If measurements affect the approved model, this trace alone cannot
establish a new snapshot or mathematical revision. Use the layout
transition in the next interaction when approved and applicable. A failed
contact or viewport check cannot be excused by unchanged node centers.

## Automatic narrow layout and supersession

```mermaid
sequenceDiagram
    participant P as Player
    participant N as NarrowLayout
    participant C as Supplied width callback
    participant L as Layout application
    P->>N: request width w1 from active automatic layout
    N->>C: load w1 for captured source and provider
    C->>L: resolve width-specific drawing
    P->>N: request w2; replace the active entry
    N->>C: load w2 for captured source and provider
    C->>L: resolve w2 drawing
    L-->>C: result for w1
    C-->>N: old map or error
    N->>N: ignore superseded entry or aborted player
    L-->>C: w2 result
    C-->>N: active w2 candidate
    N-->>P: request current fit
    P->>P: check candidate, compare active dependencies and select display
```

The current asynchronous guard compares the width entry and player abort.
The target qualification also binds the relevant measurement/revision
dependencies before using a claim. A stale candidate and stale error are
both inadmissible. Same-width observations trigger a drawing refit and
may invalidate earlier claims without changing the current width key.
A hand drawing does not take this path.

## Exact placement and drawing publication

```mermaid
sequenceDiagram
    participant L as Layout publication owner
    participant X as Exact operations
    participant V as Independent mathematical verifier
    participant D as Drawing and route checks
    participant P as Presentation
    L->>L: freeze approved measured revision and establish source correspondence
    L->>X: original scope and specified output domain
    X->>V: bound expectation plus untrusted evidence
    V-->>X: scoped receipt or diagnostic
    X-->>L: compatible checked claims and unfinished work
    L->>D: converted candidate and applicable route for active revision
    D-->>L: independent source and drawing verdicts
    L-->>P: publish resolved geometry only if required acceptance holds
    Note over L,P: New display variants require their own applicable drawing checks
```

A new measurement used by placement takes the full D1 path before an
engine proposal. A refusal by the drawing or routing boundary leaves
established mathematical facts at their original scope.
