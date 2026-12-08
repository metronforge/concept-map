# C4 views and interactions

## System context and runtime

At the C4 system-context level, authors and hosts submit Concept Maps,
receive resolved data or reports, and present output to viewers. External
integration environments include build-time/SSR hosts and browser hosts.
An external host may supply its own metric or proposal provider. Dagre and
ELK installed in-process are code dependencies with adapters, not
independent external software systems. Treat font and DOM facilities as
host/platform services when used.

```mermaid
flowchart LR
  author["Author or authoring system"]
  host["Host application (browser or server)"]
  viewer["Viewer or resolved-data consumer"]
  lib["@metronforge/concept-map (embedded library)"]
  platform["Host font / DOM facilities"]
  author -->|authored map| host
  host -->|layout, check, render or playback call| lib
  lib -->|resolved map, report, frame or markup| host
  host -->|presents data or drawing| viewer
  lib -->|optional platform reads and writes through adapters| platform
```

There is no independently executable or deployable C4 container introduced
by the library. Browser/server environments are deployment contexts of
the host. The repo's `./layout`, engine-specific subpaths, rendering,
`./dom` and element entries are import/loading boundaries, not services.
Resolved maps can cross an existing host serialization boundary; no trust
in a verifier receipt crosses automatically.

## Overall library components

```mermaid
flowchart LR
  Format["Schema and references"]
  Entry["Public layout / check"]
  Layout["Placement application"]
  Math["Exact placement operations"]
  Resolved["Resolved map data contract"]
  Frames["Presentation model and renderer"]
  DOM["DOM player and element"]
  Entry -->|value dependency| Layout
  Layout -->|domain/schema values| Format
  Layout -.->|demand runtime import| Math
  Layout -->|publishes schema values| Resolved
  Frames -->|reads schema values| Resolved
  DOM -->|value dependency| Frames
  Pure["Pure drawing refinement and checks"]
  DOM -->|allowed pure values| Pure
  Layout -->|shared geometry semantics| Pure
```

This view shows the proposed exact seam within the existing package
organization. The [current caller inventory](migration.md#caller-and-ownership-inventory)
identifies what already exists. A loaded module is not a committed model.
The render and playback entries do not receive a placement receipt as a
requirement. The [browser component and runtime views](browser-views.md)
show the actual element composition, allowed pure imports and supplied
width callback.

## Component and dependency view

In this component diagram solid arrows denote permitted compile-time
value dependencies or explicit type/schema dependencies, as labeled.
A dashed arrow denotes the only demand runtime import shown. Runtime calls
and exchanged values are separately shown in the sequence views below.
Adapters implement contracts owned on the consuming side.

```mermaid
flowchart TD
  Facade["layout and check facades"]
  App["Application workflow"]
  Domain["Source compiler and policy"]
  Geo["Snapshot / conversion / geometry check"]
  Ports["Application adapter contracts"]
  Adapter["Measurement, proposal and route adapters"]
  Bridge["Lazy math entry"]
  Ops["Scoped operations and logical search"]
  Cap["Affine, graph, simplex, lattice capabilities"]
  Ver["Independent mathematical verifier"]
  Base["Exact values, model and proof rules"]
  Render["Renderer and playback"]
  Resolved["Resolved schema"]
  Facade --> App
  App --> Domain
  App --> Geo
  App --> Ports
  Adapter --> Ports
  App -.->|demand runtime import| Bridge
  Domain -->|neutral data and construction contract only| Base
  Bridge --> Ops
  Ops --> Cap
  Ops -->|verification entry dependency| Ver
  Ver --> Base
  Cap --> Base
  App --> Resolved
  Render --> Resolved
```

Separate neutral **values and types** imported by the compiler from heavy
execution modules. No drawing checker imports a solver via a convenience
barrel. Verifier uses exact primitives and proof replay, never capabilities
or application. Keep type-only edges within intended ownership as well.
Under later implementation, dependency-cruiser can enforce prohibited
incoming/outgoing and strongly connected component edges, including
resolved dynamic imports, with a distinct lazy-edge rule for the public
no-hint import closure. Use a clean consumer build for subpath exports,
bundle size and forbidden eager chunks, plus runtime import traces for
plain layout and standalone checking. Test the verifier entry with all
candidate producers unavailable. Keep current contract and package checks.
These are proposed automated rules, not changes to the current checker.

## Composition and verifier views

The composition point is the existing layout facade and adapter
normalization around it. The caller supplies the existing engine and
measurement options; the facade normalizes them to application-owned ports.
Routing can use the local adapter. Registration here means passing those
providers to the workflow. No global registry or provider lookup from
mathematics is needed. The compiler can use neutral model data and
construction without importing the dispatcher. Type-only dependencies
remain subject to semantic ownership, even where erased at runtime.

```mermaid
flowchart TD
  Construct["Trusted ledger / scope constructors"]
  Model["Owned neutral model and scope values"]
  Dispatch["Scoped operation dispatch"]
  Producer["Applicable mathematical capabilities"]
  Verify["Independent verification entry"]
  Rules["Proof rules and exact semantics"]
  Receipt["Private receipt issuance"]
  Construct -->|value dependency| Model
  Dispatch -->|value dependency| Producer
  Dispatch -->|value dependency| Verify
  Producer -->|value dependency| Model
  Verify -->|value dependency| Model
  Verify -->|value dependency| Rules
  Verify -->|value dependency| Receipt
  Rules -->|value dependency| Model
```

This selective code-level view places scope construction and trusted
receipt issuance on different sides of replay. The dialog below gives
their runtime roles. Neither the verifier entry nor its transitive imports
can depend on producers. A shared barrel that re-exports simplex into the
checker graph violates the boundary even when a direct edge is absent.
See [fitness functions](alignment.md#architectural-fitness-functions).

```mermaid
sequenceDiagram
  participant C as Layout compiler
  participant M as Neutral constructor
  participant O as Publication owner
  participant P as Proof producer
  participant V as Independent verifier
  participant I as Private receipt storage
  C->>M: validated source occurrences and neutral values
  M-->>O: owned declarative model draft
  C->>O: source and measurement correspondence
  O->>O: compare prior publication and install paired revision
  P-->>O: candidate evidence data
  O->>V: independently bound expectation and untrusted evidence
  V->>I: issue only after exact replay
  V-->>O: scoped receipt or diagnostic
```

The last interaction illustrates acceptance through the trusted caller,
which can be the mathematical orchestrator rather than the application.
It does not require direct imports from application policy into production
or from verification into capability internals.

## Plain and specialist placement

```mermaid
sequenceDiagram
    participant H as Host
    participant A as Layout workflow
    participant E as Engine proposal
    participant C as Source or geometry check
    H->>A: layout without exact hint obligations
    A->>A: measure and freeze snapshot
    A->>E: request proposal via existing seam
    E-->>A: drawing candidate or engine diagnostic
    A->>C: run applicable public checks
    A-->>H: resolved drawing or existing diagnostic
    Note over A,C: No exact runtime import or exact SAT claim on this path
```

```mermaid
sequenceDiagram
    participant A as Application
    participant M as Mathematical execute
    participant T as Leaf capability
    participant V as Independent verifier
    A->>M: scoped model and feasibility or objective
    alt exact difference-only view
        M->>T: graph or flow request with checked correspondence
    else mixed conjunctive view
        M->>T: affine projection then scoped rational simplex
    end
    T-->>M: candidate, bound or leaf evidence
    M->>V: bind expected original claim and submit lifted evidence
    V-->>M: independently checked claim or diagnostic
    M-->>A: claims plus unfinished questions
```

## Global reduction, branching and grid exclusion

```mermaid
sequenceDiagram
    participant A as Application
    participant L as Logic and reduction
    participant T as Leaf theory
    participant V as Independent verifier
    A->>L: F, original H and deterministic budget
    L->>L: factor globally mandatory equalities
    loop needed Boolean alternatives
        L->>T: inherited view plus branch assumptions and pulled-back H
        T-->>L: rational point or local proof; grid evidence if supported
        L->>V: lift original-coordinate member or replay local proof
    end
    L->>V: check coverage for any global exclusion
    V-->>L: independently accepted claims and diagnostics
    L-->>A: rational SAT plus grid UNSAT only if each proved
    Note over L,V: Bounded misses and a failed branch stay scoped
```

If rational SAT is unverified, report only the established grid exclusion.
The exact adapter cannot substitute a tolerantly accepted point into this
result. A router receives a checked placement candidate only when one is
available in the intended domain.

## Preferences and routing

```mermaid
sequenceDiagram
    participant P as Application policy
    participant M as Math execution
    participant G as Source checks and numeric conversion
    participant R as Router
    P->>M: establish source feasibility
    P->>P: checkpoint selection; keep base revision
    P->>M: try preferred group in selection scope
    M-->>P: checked point and scoped claims
    P->>G: validate converted candidate
    P->>R: route this checked placement
    alt route compatible
        R-->>P: route for candidate and geometry revision
        P->>P: apply existing hint policy and pass drawing publication checks
    else refusal or exhausted routing
        R-->>P: candidate-scoped refusal
        P->>P: retain scoped claims and work; apply existing policy
        Note over P,R: Approved drop restores the selection checkpoint
    end
    Note over P,R: Refusal does not change source F
```

## Revisions, seeded execution and exhausted work

```mermaid
sequenceDiagram
    participant A as Application
    participant M as Scoped execution
    participant V as Independent verifier
    A->>A: save revision r and selection references
    A->>M: tentative group on revision r plus explicit seed
    M->>V: independently bind expected claim; separately pass declared seed
    V-->>M: admit issued matching receipt or replay proof; charge work
    M->>V: verify new candidate membership
    V-->>M: checked feasible incumbent
    M-->>A: incumbent plus unfinished optimality after budget limit
    A->>A: rollback references if policy declines trial
    Note over A,M: Retain spent work and the checked trial claim at its original scope
    A->>M: new measured or edited revision gets a distinct request
    M->>V: replay or transport earlier evidence only when justified
```

The default branch of this interaction is request-only, with no admitted
prior evidence. Scope travel is explicit even when the new revision
describes the same set. An operation that finishes asynchronously may
publish a current result only after checking the revision and route
candidate that the consumer still holds.

## Verification target and migration fallback

```mermaid
sequenceDiagram
    participant A as Application revision owner
    participant M as Mathematical execution
    participant S as Candidate producer
    participant V as Independent verifier
    A->>A: freeze measured geometry and publish validated ledger revision
    A->>M: choose qualified slice and bind original request
    M->>S: request scoped candidate
    S-->>M: untrusted evidence or unfinished work
    opt approved legacy candidate retry and no checked exclusion
        A->>S: candidate-only retry under remaining budget and same revision
        S-->>M: untrusted legacy candidate
    end
    M->>V: expected model, scope, domain and proposition
    M->>V: separate evidence or candidate submission
    V-->>M: issued receipt, rejected evidence or targeted undecided
    M-->>A: compatible receipts and separate diagnostics
    A->>A: source correspondence, conversion, policy and route publication checks
```

A proved exclusion is retained on its original scope. A new legacy
candidate cannot contradict it at the same scope and still pass
verification. A disputed conclusive result withholds publication.
