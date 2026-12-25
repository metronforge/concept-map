# Euclid's greatest common divisor

[Open the example](https://metronforge.github.io/concept-map/examples/gcd/).

Follow a recorded run of Euclid’s algorithm. Compare three turns of the loop with an input that needs no loop.

`index.html` has one module script from esm.sh and one
`<concept-map src="./map.json" layout="dagre">`. `map.json` contains meaning only:
no boxes, paths or label positions. No build tool or page-side adapter code is needed.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open
`http://localhost:8000/examples/gcd/`. Use HTTP rather than opening the HTML
as a `file:` URL: the component fetches its JSON. Internet access is needed for esm.sh.

## Record a run

From the repository root run `npm run build`, then `node examples/gcd/trace.mjs`.
It prints one scenario as JSON. The code runs Euclid’s algorithm on (48, 18)
and records each visit. The page still reads the hand-written scenarios in
`map.json`. To try the result, put it in a copy of the map's `scenarios` array
and validate the map as usual.

Use `recorder(map)` from `@metronforge/concept-map/trace`. Call `step(title)`
before each turn and `hop(node, values, log)` as the code runs. A hop records
only the values and words you supply, so leave out secrets. Name the arrow in
the fourth argument for parallel arrows, a self-loop or reverse travel.
Use `scenario({ id, label, repeat: ["loop"] })` to number every loop pass.

For a run longer than 200 hops, choose a smaller input when it tells the same
story. Call `skip()` on particular steps to leave them out, or pass
`shorten: { first: 2, last: 1 }` to `scenario()` to keep the ends of each run
of matching turns. Each omitted turn must return to its starting box.
A gap takes one hop and carries the values reached in the real run.
Use `gap: n => ({ title: "More turns", text: String(n) })` to reword it.
The recorder accepts at most 100,000 hops before shortening.

## What this example works around

- Repeat badges for different turns share a point in Whole map mode. Select
  Loop 1, Loop 2 or Loop 3 in Step by step to see its individual badge.
- The flow is a hand-written trace, not an interpreter. It records all three loop turns for (48, 18); no JavaScript computes a run on the page.
- The state panel shows the values of a, b and r from the recorded hops.
- The b = 0? test is a rectangular node until diamond shapes exist. Repeat badges name the same loop edge at three steps; their positions come from layout, not coordinates in the source.

- The page stacks the diagram and explanation and caps the SVG at its natural width.
  A narrow viewport shrinks the diagram to fit without horizontal scrolling.
- Automatic step badges can cover edge text in Whole map mode. Step by step
  and the written explanation remain useful when a label is obscured.

<!-- x-release-please-start-version -->

The module and stylesheet use the published npm version 0.10.0 through esm.sh:

- Module: `https://esm.sh/@metronforge/concept-map@0.10.0/element`
- Stylesheet: `https://esm.sh/@metronforge/concept-map@0.10.0/css`

<!-- x-release-please-end -->

The page also supplies a readable width, a container for the player and host colours;
the package CSS is loaded separately from the script.
