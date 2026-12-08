# C4 views and interactions

## System context and runtime

The library resolves Concept Map input for a host, renders frames and
supports playback. Callers can run it on a server or in a browser. Engines
and font measurement are adapters in the host runtime. Rendering and DOM
playback use only resolved data. The design creates no process, transport,
database or independently deployed solver.

```mermaid
flowchart LR
  author["Map author / host application"]
  lib["@metronforge/concept-map"]
  metrics["Font metrics or browser measurement"]
  eng["Dagre / ELK"]
  viewer["Resolved map consumer / viewer"]
  author -->|source, layout or check request| lib
  lib -->|measurement| metrics
  lib -->|proposal| eng
  lib -->|resolved geometry or report| viewer
```

## Component and dependency view

Arrows indicate allowed code dependencies, including the lazy bridge.
Adapters implement contracts owned on the consuming side. The composition
point selects the adapters. No direct adapter import from the mathematical
subsystem is allowed.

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
  App --> Bridge
  Domain --> Base
  Bridge --> Ops
  Ops --> Cap
  Ops -->|expected context and untrusted submission| Ver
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
