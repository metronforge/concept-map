# Public-input check inventory

Source review and 20 focused observations at commit
`99840e9c3ed4a5d99aa1bd7c7eb062c4a64a9247`, 4 December 2026.
This inventories the eight input paths named below against six kinds of
check: **eight paths, 48 documented cells**, previously no fresh inventory.
It is a call-path inventory, not a security score or a count of invariants
proved by tests. No production code, tests, limits or CI thresholds changed.

## Checks at each boundary

“None” means no call at that boundary; a caller may have checked earlier.
“Later” means consumption can reach a check after the value has been accepted.
Schema numbers are finite, but that does not enforce the checker's ±1e9
coordinate domain or bound input size. URL filtering concerns rendered map
links, not the custom element's fetch URL.

| Input path                              | Structural schema                                | `validateReferences`                                       | Link URL policy                            | SVG path grammar                                               | Finite-coordinate domain                                 | Resource caps |
| --------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------- | -------------------------------------------------------- | ------------- |
| Element JSON or assigned map            | Source or resolved schema                        | Only through built-in source layout                        | Later, when rendered                       | No check for resolved input; later drawing checks              | Schema finite numbers; later drawing checks              | None          |
| Element host `MapLayout` result         | Resolved schema                                  | None                                                       | Later, when rendered                       | Later drawing checks                                           | Schema finite numbers; later drawing checks              | None          |
| `mount(host, map)`                      | None; typed resolved input                       | None                                                       | Through `renderFigure`                     | Later drawing checks                                           | Later drawing checks                                     | None          |
| Server `renderFigure` / `renderSvg`     | None; typed resolved input                       | None                                                       | Figure content links; SVG has no map links | None; path attribute escaped                                   | None                                                     | None          |
| `layout(input, engine)`                 | Source or resolved schema                        | Before measuring or engine call; also on generated results | None; layout does not render links         | `strict` checks every path; non-strict resolved input retained | Schema finite numbers; `strict` checks drawn domain      | None          |
| External engine result through `layout` | `LayoutResultSchema`, then resolved schema       | On resolved output                                         | None                                       | Engine gives points; generated paths checked by `strict`       | Schema finite numbers; `strict` checks drawn domain      | None          |
| Host `narrowLayout` result              | None at cache boundary                           | None                                                       | Later, if rendered as panel content        | Later refinement/presentation checks                           | Later refinement/presentation checks                     | None          |
| `check(source, resolved)`               | None; typed inputs, partial structure comparison | None                                                       | None                                       | Every edge, consuming all characters                           | Drawn shapes and view box; invalid options also rejected | None          |

Source anchors (paths below are relative to the repository root):

- `src/element/input.ts`: `readInput` selects assigned data, inline/server
  JSON or a fetched response. It parses only the selected JSON.
  `resolveInput` parses schemas. A built-in engine delegates to `layout`;
  a host callback's result goes only through `ResolvedMapSchema.parse`.
- `src/dom/mount.ts`: renders before hydration comparison and constructs
  `MapPlayer`. Neither operation calls a map schema or `validateReferences`.
  `src/dom/narrowLayout.ts` caches the returned callback value directly.
  The built-in element's narrow callback calls `layout` again; this differs
  from a host callback supplied directly to the player.
- `src/dom/refine.ts`: fits geometry, refines annotations and runs label or
  hard-contact checks during presentation selection. These checks happen
  after initial SVG geometry writes and do not establish a complete input
  validation boundary. They do not replace reference validation.
- `src/render/figure.ts`, `svg.ts`, `concepts.ts`, `panel.ts` and `url.ts`:
  renderers take typed values. Text and path attributes are escaped;
  map-content links use `link` and the shared `isSafeUrl` policy. Unsafe
  schemes become text in a span. Schema URL syntax is a separate check:
  source URLs use `z.url()`, while deeper hrefs are strings.
- `src/layout/layout.ts`: parses and validates references before layout,
  retains complete resolved input, checks required constraints on generated
  drawings and loads the full geometric report only for `strict`.
  Internal candidate safety checks do not imply every returned non-strict
  input has passed the full checker.
- `src/layout/place.ts` and `check.ts`: a custom engine receives a cloned
  problem. Its result must have the exact expected node, edge and lane keys;
  node boxes must fit measured labels, and edges need at least two points.
  Exceptions become engine-failure outcomes. `resolve.ts` parses the
  reconstructed resolved map. This engine port differs from `MapLayout`,
  which returns an entire resolved map.
- `src/layout/stages/report.ts`, `drawn.ts`, `path-syntax.ts`,
  `finite-domain.ts` and `contact-inputs.ts`: `check` verifies node/edge key
  sets and edge endpoints agree between source and drawing, parses paths,
  measures drawn shapes and rejects coordinates/extents outside ±1e9.
  The drawn-domain guard covers nodes, arrow-label boxes, sampled routes,
  arrow/repeat/node-step positions and the view box; it does not inventory
  every numeric field, such as frame and lane geometry or saved measurement
  metadata. It is not a full semantic comparison or a schema/reference
  validator.

No maximum map node/edge count, text length, path command count, JSON byte
size, or fetch response size was found on these call paths. The bounded
relation search and one-entry narrow-result cache limit their own work;
they are not general input resource caps. Fixed tuple sizes, required fields
and minimum array sizes are structural checks, not maximum-size policies.
The coordinate limit bounds numerical magnitude, not memory or execution time.

## Frame endpoints in book map 2.1

The four original-input corpus attempts reject `edges.timeout_outer.to` because
`outer` is a frame, not a node. This is a boundary-contract mismatch, not a
fixture typo: [the accepted frame-endpoint decision](../../adr/0016-frame-edge-endpoints.md)
explicitly preserves this authored distinction and defers implementation.
The structural schema permits endpoint strings without resolving their target.
[FORMAT.md](../../FORMAT.md#shared-fields) lists `from` and `to` without a
node-only restriction; the resolved SVG renderer draws the stored path without
looking up its endpoint. In contrast, `validateReferences` checks both ends
against `map.nodes` only, so `layout` rejects this otherwise renderable map.
Frames are therefore allowed structurally and in resolved rendering, and are
part of the accepted intended semantics; source layout does not implement that
contract yet. No fixture translation, invisible node, validator change or new
policy decision is introduced here. The [pipeline survey](pipeline.md) keeps
these four rejections distinct from four successful comparison-copy cases.

## Focused observations

These 20 observations use the framework React example as a valid base,
changing one field at a time. They observe current boundaries without
asserting that all typed APIs must accept arbitrary JSON.

| Observation                                                                            | Count | Result                                           |
| -------------------------------------------------------------------------------------- | ----: | ------------------------------------------------ |
| Unknown edge endpoint through schema, element resolved input and element host callback |     3 | Accepted at those boundaries                     |
| Same unknown endpoint through reference oracle and `layout`                            |     2 | Rejected, naming `edges.ab.from`                 |
| Malformed path through schema, non-strict resolved `layout` and SSR                    |     3 | Accepted; SSR emits escaped path data            |
| Same malformed path through `check` and strict `layout`                                |     2 | Rejected at trailing comma                       |
| Coordinate 2e9 through schema                                                          |     1 | Accepted                                         |
| Infinity through schema                                                                |     1 | Rejected as invalid number                       |
| Coordinate 2e9 or Infinity through `check`                                             |     2 | Rejected by drawn-domain guard                   |
| Unsafe deeper href through schema                                                      |     1 | Accepted as a string                             |
| Same deeper href through SSR                                                           |     1 | Rendered without an unsafe href                  |
| Incomplete narrow callback value at cache boundary                                     |     1 | Cached unchanged; not a successful player render |
| Engine result missing a node, undersized box or infinite coordinate                    |     3 | Rejected by `checkedResult`                      |
| Total                                                                                  |    20 | Observations, not 20 new regression tests        |

The distinctions recur across at least three paths: structural validation
alone does not check endpoint references, path syntax, URL policy or the
checker's numerical domain. The existing FORMAT contract explicitly leaves
cross-references to the host; LAYOUT explicitly says `check` does not replace
schema/reference validation. These are trust-policy gaps for the author to
resolve, not newly classified mutation survivors or demonstrated violations
of the published typed-input contract. This inventory changes no trust policy.

`mount` and live DOM presentation were inspected in source, not exercised
with a fake DOM or browser. A cached incomplete value proves only that the
cache does not parse, not that the player can use it safely.

## Reproduce the observations

Run `npm run build`, then this command from the repository root. The full
measured harness also saves outcomes and SHA-256 hashes of the 18 source
files in `.cache/test-strength/inputs/probes.json`. Its script and log stay
beside that file. These raw artifacts are not needed to run this command.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import { ResolvedMapSchema } from './dist/schema.js';
import { layout, check, validateReferences } from './dist/layout/index.js';
import { resolveInput } from './dist/element/input.js';
import { renderFigure } from './dist/render/figure.js';
import { NarrowLayout } from './dist/dom/narrowLayout.js';
import { checkedResult } from './dist/layout/check.js';
import { stripGeometry } from './scripts/comparison/maps.mjs';
const raw = JSON.parse(readFileSync('examples/frameworks/react/map.json'));
const base = ResolvedMapSchema.parse(raw);
const unusedEngine = { layout: () => { throw new Error('unexpected engine call'); } };
const outcomes = [];
async function observe(name, run) {
  try { outcomes.push({ name, outcome: 'returned', value: await run() }); }
  catch (error) { outcomes.push({ name, outcome: 'threw', error: error.name, message: error.message }); }
}
const changed = (edit) => { const map = structuredClone(base); edit(map); return map; };
const node = Object.keys(base.nodes)[0];
const edge = Object.keys(base.edges)[0];
const badRef = changed(m => { m.edges[edge].from = 'unknown_node'; });
const badPath = changed(m => { m.edges[edge].path = 'M0 0 L1 1,'; });
const huge = changed(m => { m.nodes[node].box[0] = 2e9; });
const infinity = changed(m => { m.nodes[node].box[0] = Infinity; });
await observe('schema unknown endpoint', () => !!ResolvedMapSchema.parse(badRef));
await observe('reference oracle unknown endpoint', () => validateReferences(badRef));
await observe('element resolved unknown endpoint', async () => !!(await resolveInput(badRef)).map);
await observe('element custom callback unknown endpoint', async () => !!(await resolveInput(stripGeometry(base), async () => badRef)).map);
await observe('layout unknown endpoint', () => layout(badRef, unusedEngine));
await observe('schema malformed path', () => !!ResolvedMapSchema.parse(badPath));
await observe('layout resolved malformed path nonstrict', async () => !!(await layout(badPath, unusedEngine)));
await observe('layout resolved malformed path strict', () => layout(badPath, unusedEngine, { strict: true }));
await observe('checker malformed path', () => check(base, badPath));
await observe('SSR malformed path escaped attribute', () => renderFigure(badPath).includes('d="M0 0 L1 1,"'));
await observe('schema oversized coordinate', () => !!ResolvedMapSchema.parse(huge));
await observe('schema infinite coordinate', () => !!ResolvedMapSchema.parse(infinity));
await observe('checker oversized coordinate', () => check(base, huge));
await observe('checker infinite coordinate', () => check(base, infinity));
const unsafe = changed(m => { m.deeper = [{ title: 'Unsafe', href: 'javascript:alert(1)', why: 'Probe' }]; });
await observe('schema unsafe deeper URL', () => !!ResolvedMapSchema.parse(unsafe));
await observe('SSR unsafe deeper URL filtered', () => {
  const html = renderFigure(unsafe);
  return html.includes('class="unsafe-link"') && !html.includes('href="javascript:');
});
await observe('narrow callback result cached without parse', async () => {
  const invalid = { id: 'not-a-map' };
  let signalReady;
  const ready = new Promise(resolve => { signalReady = resolve; });
  const cache = new NarrowLayout(async () => invalid, new AbortController().signal, signalReady, new EventTarget());
  cache.get(24); await ready;
  return cache.get(24) === invalid;
});
const graph = { nodes: [{ id: 'a', width: 10, height: 10 }], edges: [], lanes: [] };
await observe('engine result missing node', () => checkedResult({ nodes: {}, edges: {}, lanes: {} }, graph));
await observe('engine result undersized node', () => checkedResult({ nodes: { a: [0, 0, 1, 1] }, edges: {}, lanes: {} }, graph));
await observe('engine result infinite coordinate', () => checkedResult({ nodes: { a: [Infinity, 0, 10, 10] }, edges: {}, lanes: {} }, graph));
console.log(JSON.stringify(outcomes, null, 2));
JS
```

## Validation and remaining work

The before/after full-pipeline surveys each attempted 140 cases: 136 checked
drawings, four rejections, 29 hard cases and 263 hard defects. Every case
outcome and drawing hash matched. Elapsed times were 37.63 and 43.34 seconds;
the latter overlapped validation work and is not a performance comparison.
The mutation recount remains one of four fresh groups, with 22 manually
reviewed survivors. No mutation run was added for this source inventory.

All 20 probe outcomes reproduce exactly, and all 18 recorded source hashes
are unchanged. Related unit tests passed: 885 tests in 86 files, 8.57 seconds.
No drawing code changed, so no sketch scorer, pictures or browser tests were
needed. `UNIT_TEST_BUDGET_SECONDS=60 npm run verify` passed, including formatting,
lint, type checks, the fast unit suite (1,733 tests; 13.5 seconds including
startup), dependency/schema/API/contract checks, size/package checks and demo
build. The first verify run also passed but inherited a 120-second environment
budget; the explicit rerun restores the required 60 seconds without changing
the script. Its output is `verify-60.log` under
`.cache/test-strength/inputs/`, beside the separate before/after corpus
reports, reproduction script, probe results and measurement totals.

This completes only the public-input portion of the inventory. The promised
geometric/semantic invariants still need counting and mapping to oracles;
the remaining mutation groups, pairwise interactions, MC/DC and snapshot
sampling remain open. The trust-model follow-up should decide where host
validation ends and library validation begins, including resource caps.
Any resulting test work must use fast-check properties and MC/DC for compound
conditions, as the author requires. The final cross-report recommendation
waits for the other measurements; this report adds no enforcement rule.
