# Axis solving and model construction mutation baseline

Fresh final relation-group slice, 5 December 2026; report only.

## Results

Source revision: `9a860be9e06bb9b351042c1f504c5a01975377b4`. Both unit suites ran through
`vitest.all.config.ts`, per-test coverage, four workers, static mutants retained
and a 20,000 ms additional timeout allowance. Initial pass: 905 tests in
118 seconds. External wall time: **1345.20 seconds**. Node 24.12.0, Linux,
22 logical CPUs reported; no concurrent test/check commands during Stryker.

| Module                                 | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| -------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/relations/stated-axis.ts`  |     178 |    128 |        17 |       28 |           5 | 81.46% |
| `src/layout/relations/stated-model.ts` |     143 |    112 |         5 |       26 |           0 | 81.82% |

Score is (killed + timed out) / generated, excluding runner errors if any.
Timeouts are detections, not asserted mismatches. All 13 requested relation
modules now have fresh runs, completing the fourth mutation group. Six earlier
parser runner errors remain inconclusive; no score here resolves those errors.

## Manual review

| Module            | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ----------------- | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| `stated-axis.ts`  |         11 |               6 |                    0 |             14 |              2 |    33 |
| `stated-model.ts` |          0 |               8 |                    0 |             18 |              0 |    26 |

All 59 undetected mutants were read individually; `review.py` below
records file, line, mutator, class and reason through `review-candidates.json`.
The class names match the task. “Untested branch” includes missing input
partitions, not only a line with no execution. All 59 replacements
were compared with original modules using unchanged compiled dependencies.

Reviewed undetected mutants rise from 337 to **396**: 364 survivors and
32 uncovered replacements. This slice has 11 equivalent replacements, 14
untested input partitions, 32 missing oracles, two unread messages and no
snapshot/exact-value cases. Nine static mutants were generated. No runner
errors or ignored mutants occurred in this slice.

Representative findings (ids are local to this raw report):

- **Equivalent:** axis 31 changes division by the reduced integer denominator
  into multiplication; that denominator is always 1. Axis 56/59 changes a
  pure-model error path that cannot follow a successful model with the same
  pins and boxes. Axis 139/149 removes checks already implied by preceding
  guards. These are producer/consumer arguments, not conclusions from zero
  probe differences alone.
- **Untested partitions:** model 241/246 adds separations when the across-axis
  boxes exactly touch; model 295 reverses a nonzero settlement offset. Axis
  144 leaves stale offsets after a middle node exhausts its trials, affecting
  the next node in a controlled three-node sequence. A real model probe
  distinguishes pin exclusion when a pinned node also has an offset (277).
- **Missing oracles:** axis 37/40/48 changes `preferenceConflict` without
  changing branch status; selection uses that flag to label a refused hint
  contradictory or undecided. Axis 119/120 removes settlement or its order
  while feasibility properties remain true. Model 224/270/299 changes pin,
  separation or engine-anchor metadata without an independent row oracle.
  Some tags are not consumed separately today; those findings concern the
  internal typed row contract, not a demonstrated public failure.
- **Unread messages:** axis 66 erases the source-grid refusal reason; axis
  169 erases the ordinary grid refusal reason. Existing assertions read
  status/axis rather than these exact explanatory strings.

The real model probes use 96 cases across axes, directions and engine/source
mode, with independent original checks for origin, variables, source-only
rows, pins and off-grid refusal. The 27 controlled axis cases check original
status plus selected flag, pin-exclusion and settlement-coordinate expectations.
Dependencies are replaced only in those axis probes; their traces and changed
returns do **not** establish a source map that reaches each situation. In
particular `pure-error` and `settle-error` intentionally violate the model
producer invariant and do not refute the equivalent classifications.
All 123 original cases pass their expectations/characterizations. The 3,387
mutant/case comparisons yield 599 differing observations, including 568 changed
returns/errors; every non-equivalent replacement is distinguished. Signed-zero
metadata differences are included in the raw comparison counts, but the offset
classifications use nonzero-coordinate changes.
No new production bug is demonstrated; no fixes or test rewrites are made.

The distinction matters for follow-ups: keep source-geometry property oracles,
add an independent candidate row/flag oracle where that contract matters, and
partition settlement tests by zero/nonzero offsets, multiple released nodes
and exhaustion between successes. Apply MC/DC to compound conflict predicates;
a raw mutation-score floor should not count unreachable guards as missing tests.
The final recommendation and cost experiment remain for the wrap-up report.

## Reproduction

Raw reports, reviewed rows, source/test hashes, execution witnesses and probes
stay in `.cache/test-strength/relation-axis-model/`. Save the script blocks
below at their stated paths. From the repository root:

```sh
npm run build
mkdir -p .cache/test-strength/relation-axis-model
python3 - <<'PY'
import pathlib,json,hashlib,subprocess
r=pathlib.Path('.cache/test-strength/relation-axis-model')
files=list(pathlib.Path('test/unit').rglob('*.test.ts'))+[pathlib.Path('src/layout/relations/stated-axis.ts'),pathlib.Path('src/layout/relations/stated-model.ts'),pathlib.Path('vitest.all.config.ts')]
(r/'baseline.json').write_text(json.dumps({'sourceTestHashes':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files},'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()},indent=2)+'\n')
c=json.loads(pathlib.Path('stryker.config.json').read_text())
c.update(mutate=['src/layout/relations/stated-{axis,model}.ts'],reporters=['clear-text','json'],concurrency=4,timeoutMS=20000,coverageAnalysis='perTest',jsonReporter={'fileName':str(r/'mutation.json')})
(r/'stryker.config.json').write_text(json.dumps(c,indent=2)+'\n')
PY
/usr/bin/time -p -o .cache/test-strength/relation-axis-model/time.txt npx stryker run .cache/test-strength/relation-axis-model/stryker.config.json > .cache/test-strength/relation-axis-model/run.log 2>&1
python3 .cache/test-strength/relation-axis-model/summarize.py
python3 .cache/test-strength/relation-axis-model/review.py
python3 .cache/test-strength/relation-axis-model/summarize.py
node .cache/test-strength/relation-axis-model/probes.mjs
npm run typecheck
npm run lint
npx vitest related src/layout/relations/stated-axis.ts src/layout/relations/stated-model.ts --run
```

This does not change the weekly mutation config, production code, tests,
thresholds or check bands. No sketch scorer or pictures are needed because
no drawing-producing code changed. No browser tests ran locally.

## Research scripts

### `.cache/test-strength/relation-axis-model/summarize.py`

<!-- prettier-ignore -->
```text
"""Recount outcomes and check provenance; classifications remain manual."""
import collections
import hashlib
import json
import pathlib

root = pathlib.Path(__file__).parent
report = json.loads((root / 'mutation.json').read_text())
baseline = json.loads((root / 'baseline.json').read_text())
for filename, digest in baseline['sourceTestHashes'].items():
    assert hashlib.sha256(pathlib.Path(filename).read_bytes()).hexdigest() == digest, filename
counts = {}
candidates = []
for filename, data in report['files'].items():
    source = pathlib.Path(filename).read_bytes()
    assert source.decode() == data['source'], filename
    assert hashlib.sha256(source).hexdigest() == baseline['sourceTestHashes'][filename]
    outcomes = collections.Counter(m['status'] for m in data['mutants'])
    total = sum(outcomes.values())
    valid = total - outcomes['Ignored'] - outcomes['CompileError'] - outcomes['RuntimeError']
    counts[filename] = dict(outcomes, total=total,
        score=100 * (outcomes['Killed'] + outcomes['Timeout']) / valid)
    for m in data['mutants']:
        if m['status'] not in ('Survived', 'NoCoverage'):
            continue
        start, end = m['location']['start'], m['location']['end']
        lines = data['source'].splitlines()
        candidates.append(dict(file=filename, id=m['id'], line=start['line'],
            mutator=m['mutatorName'], status=m['status'], replacement=m['replacement'],
            original='\n'.join(lines[start['line']-1:end['line']]),
            classification=None, reason=None, tests=m.get('coveredBy', [])))
(root / 'counts.json').write_text(json.dumps(counts, indent=2)+'\n')
(root / 'review-candidates.json').write_text(json.dumps(candidates, indent=2)+'\n')
print(json.dumps(counts, indent=2))
review_path = root / 'survivors.json'
if review_path.exists():
    review = json.loads(review_path.read_text())
    assert {m['id'] for m in review} == {m['id'] for m in candidates}
    allowed = {'equivalent mutant', 'untested branch', 'snapshot/exact value',
               'missing oracle', 'message text no test reads'}
    by_id = {m['id']: m for m in candidates}
    classes = {}
    for m in review:
        assert m['classification'] in allowed and m['reason']
        for key in ('file', 'line', 'mutator', 'status', 'replacement', 'original'):
            assert m[key] == by_id[m['id']][key], (m['id'], key)
    for filename in counts:
        classes[filename] = dict(collections.Counter(
            m['classification'] for m in review if m['file'] == filename))
    (root / 'class-counts.json').write_text(json.dumps(classes, indent=2)+'\n')
    print(json.dumps(classes, indent=2))
else:
    for m in candidates:
        print(f"{m['id']} {m['file']}:{m['line']} {m['mutator']} {m['status']}\n"
              f"  {m['original']}\n  => {m['replacement']}")

# Preserve the exact execution witnesses for manual assertion review.
tests = {t['id']: {'file': filename, 'name': t['name']}
         for filename, data in report['testFiles'].items() for t in data['tests']}
witnesses = [{'id': m['id'], 'tests': [tests[i] for i in m['tests']]}
             for m in candidates]
(root / 'coverage-witnesses.json').write_text(json.dumps(witnesses, indent=2)+'\n')
print(json.dumps({'sourceTestHashes': len(baseline['sourceTestHashes']),
    'staticMutants': sum(m.get('static', False) for d in report['files'].values()
                         for m in d['mutants'])}))
```

### `.cache/test-strength/relation-axis-model/review.py`

<!-- prettier-ignore -->
```text
"""Manual source, dependency and execution-witness review; report-local ids."""
import json,pathlib
r=pathlib.Path(__file__).parent
E='equivalent mutant';U='untested branch';M='missing oracle';T='message text no test reads'
notes={}
def note(ids,kind,reason):
 for i in ids.split():
  assert i not in notes
  notes[i]=(kind,reason)
note('31',E,'nearbyMixedGrid returns reduced rationals from ratio or the checked classifyMixed producer. Integral reduced coordinates have denominator 1, so multiplication and division agree here; arbitrary noncanonical mock rationals are outside that producer contract.')
note('56 58 59 60',E,'axisModel returns a string only for an off-grid required pin. The initial engine model already checked the same pins, axis and boxes; engine:false cannot introduce this error. Mock pure-error cases deliberately violate that producer invariant.')
note('128 130',E,'Settlement changes offsets only; addPins ignores offsets. A successful initial axisModel therefore cannot become a string during settlement. Bypassing its string ternary agrees on reachable model inputs; the mock settle-error trace is unreachable.')
note('139 141',E,'The preceding ternary returns null for a string model. A truthy result therefore already proves model is not a string; this final conjunct is redundant even in the controlled probes.')
note('149 151',E,'last is assigned only after result is truthy and not contradictory. Its stored result cannot later become contradictory, so removing this disjunct changes no outcome; the separate !last guard remains.')
note('4',U,'Covering tests do not distinguish a null classifyMixed result at this guard. Controlled null/budget cases show the original returning undecided while the replacement dereferences null; public reachability of the exact synthetic sequences is not claimed.')
note('26',M,'186 covering tests do not read the internal moved-coordinate map independently. Applying extra fixed coordinates may preserve the final boxes; the controlled placed case exposes an origin/unreleased entry that the original omits.')
note('37 39',M,'79 covering tests do not independently assert preferenceConflict for required-only or engine-supported conflicts. Controlled branch and branch-engine cases change this flag while retaining branch status.')
note('40',M,'The all-versus-some origin condition lacks an independent preferenceConflict oracle. Mixed engine-preferred and authored-required support distinguishes the flag; branch-only assertions miss it.')
note('42 45',M,'The engine-origin exclusion is not independently asserted on the returned preferenceConflict flag. Controlled engine-supported conflicts retain branch status but wrongly become preference conflicts.')
note('48',M,'The preferred-strength condition is not independently asserted on the returned preferenceConflict flag. A controlled required-only support changes false to true without changing branch status.')
note('66',T,'The source-grid undecided status and axis are asserted in uncertainty controls, but the exact explanatory reason string is not read.')
note('169',T,'Undecided/refusal checks do not assert the exact no-checked-grid-placement reason; erasing it leaves their selected status/axis assertions intact.')
note('104 106',U,'Only four tests execute the free-subject search and none executes its predicate. A controlled pinned-a/free-b retry places b in the original but stops undecided when the predicate never selects a subject.')
note('105 107',U,'The free-subject predicate has no existing execution witness. A controlled pinned-a/free-b retry shows the original excluding a while the replacement releases it; the returned moved map and search state change.')
note('119 129',M,'Settlement can be removed or bypassed while existing geometry properties pass. The controlled release case returns a=0 with settlement and a=1.5 from the fallback; no independent nearest-tried-offset oracle distinguishes this in covering tests.')
note('120 122 123',M,'186 covering tests permit settlement order to change. Controlled two-node dependent settlement returns different coordinates when insertion order replaces reverse subject order; no independent order/preservation oracle reads this choice.')
note('144',U,'114 covering tests omit three released nodes where the middle node exhausts every offset. Failed offsets must be deleted before settling the next node; the controlled stale-offset case changes a returned coordinate.')
note('114',M,'The zero-offset candidate is not independently required before nonzero trials. Controlled settlement changes a previously retained engine coordinate when zero is removed; feasible hint properties alone permit it.')
note('117',M,'The nonzero offset schedule lacks an independent retained-candidate oracle. Controlled settlement requiring -2 ticks succeeds there in the original but falls back after the offset list is emptied.')
note('188',M,'131 covering tests lack an independent numeric oracle for the conditional separation gap. A small drawn gap changes after division replaces grid flooring; source-hint feasibility does not require retaining that engine spacing.')
note('224',M,'124 covering tests do not independently assert the pin-row role. Geometry and certificates rebuilt through the same producer can agree with a changed pin tag; the real model grid-pin probe exposes the row difference.')
note('225',M,'124 covering tests do not independently assert authored pin provenance. Pin coordinates remain identical while a real model grid-pin probe returns an empty origin; shared producer/checker metadata is not an independent oracle.')
note('231',U,'227 covering tests do not distinguish rank-axis engine spacing from cross-axis spacing when the engine-derived bound is retained. A right-direction x-axis model with sufficient drawn room produces gap 64 instead of 32.')
note('241',U,'Existing geometry properties do not distinguish exact contact at the first across-axis boundary. The opposite-touch model must omit the conditional separation; the replacement adds a row.')
note('246',U,'Existing geometry properties do not distinguish exact contact at the second across-axis boundary. The touch model must omit the conditional separation; the replacement adds a row.')
note('253',U,'Covering tests do not distinguish reversed box order for this retained candidate row. The reverse model puts b before a, whereas the replacement always follows object insertion order.')
note('255',U,'The tie orientation of equal leading coordinates lacks a distinguishing input assertion. The overlap model changes from a-before-b to b-before-a on y; this is an internal candidate partition, not a proven public failure.')
note('267',M,'The engine separation minimum tag is not independently asserted. Normalization treats every non-equal tag as a minimum, preserving numeric rows; the real model probe exposes the changed internal row contract only.')
note('270',M,'The entire conditional separation origin record can disappear without an independent candidate-provenance oracle. Bounds stay numeric equivalents while returned metadata loses path, axis, role, origin, tier and strength.')
note('271',M,'Conditional separation paths are not independently asserted. The real base model changes nodes.b to empty while retaining the geometric inequality.')
note('272 274',M,'Conditional separation role/tier tags are not independently read. The base model returns altered row metadata with identical numeric inequalities; no public outcome difference is claimed for these tags alone.')
note('273 275',M,'Conditional separation engine/preferred provenance is not independently asserted. Real model rows change while geometric feasibility properties can still pass; downstream conflict classification consumes these fields.')
note('277',U,'Covering tests omit a pinned node with a nonzero settlement offset. The real grid-pin model gives that node an extra engine anchor after the pin exclusion is erased; initial release-set exclusion masks the change without an offset.')
note('288 292',M,'Settlement anchor names lack an independent row-identity oracle. Nonempty offsets must use settle:<id>; the real settle/zero-offset models instead return engine:<id> or an empty prefix, with the same anchor coordinate.')
note('295',U,'Covering tests do not distinguish the sign of a nonzero settlement offset. The real settle model changes +3 ticks to -3 ticks; signed-zero-only raw differences are not the evidence for this classification.')
note('296',U,'Covering tests do not distinguish drawing-unit conversion of a nonzero settlement offset. The real settle model multiplies three ticks by 64 instead of adding 3/64 to the rounded coordinate.')
note('299',M,'The whole engine-anchor origin record can disappear while covering geometry tests pass. The real base model returns the same anchors without their path, axis, role, origin, tier and strength metadata.')
note('300',M,'Engine-anchor source paths are not independently asserted. The base model changes nodes.a and other node paths to empty without moving the anchors.')
note('301 303',M,'Engine-anchor role/tier tags lack an independent row-metadata oracle. Real model differences concern the internal origin-record contract; no public drawing difference is claimed for these tags alone.')
note('302 304',M,'Engine-anchor engine/preferred provenance lacks an independent oracle. Real models expose the changed origin records; downstream preference-conflict classification consumes those fields.')
review=json.loads((r/'review-candidates.json').read_text())
assert {m['id'] for m in review}==notes.keys()
for m in review:m['classification'],m['reason']=notes[m['id']]
(r/'survivors.json').write_text(json.dumps(review,indent=2)+'\n')
```

### `.cache/test-strength/relation-axis-model/setup.mjs`

<!-- prettier-ignore -->
```text
import fs from 'node:fs/promises';
import ts from 'typescript';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export const root='.cache/test-strength/relation-axis-model';
export async function moduleOf(source,file,mock=false){
 let js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
 if(mock) js=js.replace(/import \{ axisModel, ORIGIN \}[^;]+;/,'const ORIGIN="@origin";const axisModel=(...args)=>globalThis.__axisProbe.axisModel(...args);');
 if(mock) js=js.replace(/import \{ ([^}]+) \}[^;]+;/g,(statement,names)=>{
  const list=names.split(',').map(n=>n.trim());
  const mocks=['mixedInput','classifyMixed','nearbyMixedGrid','supportOf','deferChoices','sourceCertificate'];
  return list.every(n=>mocks.includes(n))?list.map(n=>`const ${n}=(...args)=>globalThis.__axisProbe.${n}(...args);`).join('\n'):statement;
 });
 js=js.replace(/from "([.][^"]+)"/g,(_,p)=>`from "${pathToFileURL(path.resolve('dist',path.dirname(file).replace(/^src\//,''),p)).href}"`);
 return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
}
export function replaced(source,m){
 const lines=source.split('\n'), s=m.location.start,e=m.location.end;
 const offset=p=>lines.slice(0,p.line-1).reduce((n,x)=>n+x.length+1,0)+p.column-1;
 return source.slice(0,offset(s))+m.replacement+source.slice(offset(e));
}
export function observe(fn,args){try{return {value:fn(...structuredClone(args))}}catch(e){return {error:e.message,name:e.name,data:e.data}}}
```

### `.cache/test-strength/relation-axis-model/model-cases.mjs`

<!-- prettier-ignore -->
```text
import {statedRows} from '../../../dist/layout/relations/stated-rows.js';
export function cases(){
 const out=[];
 for(const axis of ['x','y'])for(const direction of ['down','right'])for(const engine of [true,false]){
  const input={boxes:{a:[-0.007,0,40,20],b:[80.001,0,60,30],c:[240,100,40,20]},direction,lanes:[],pins:[],sameRank:[],rankGap:64,crossGap:32};
  const hints=[{kind:'relation',node:'b',of:'a',side:axis==='x'?'right':'below',gap:3,exact:false,strength:'required',origin:'stated',path:'r'},
   {kind:'between',node:'b',of:['a','c'],axes:[axis],at:[1,3],strength:'preferred',origin:'stated',path:'p'}];
  const authored=hints.flatMap(h=>statedRows(h,new Map(Object.entries(input.boxes).map(([k,b])=>[k,b.slice(2)])),()=>32));
  if(typeof authored==='string')throw Error(authored);
  const base={input,boxes:input.boxes,axis,engine,authored,released:new Set(),deferred:new Set()};
  const add=(name,change)=>out.push({name:`${axis}/${direction}/${engine}/${name}`,args:[change(structuredClone(base))]});
  add('base',x=>x);
  add('release',x=>({...x,released:new Set(['a','b'])}));
  add('settle',x=>({...x,released:new Set(['a','b']),offsets:new Map([['a',3],['b',-2]])}));
  add('zero-offset',x=>({...x,offsets:new Map([['a',0]])}));
  add('defer',x=>({...x,deferred:new Set(['separation:a:b'])}));
  add('reverse',x=>{x.boxes.a[0]=200;return x});
  add('touch',x=>{x.boxes.b[1]=20;return x});
  add('opposite-touch',x=>{x.boxes.a[1]=30;return x});
  add('overlap',x=>{x.boxes.b[0]=20;return x});
  add('small-gap',x=>{x.boxes.b[0]=40.023;return x});
  add('offgrid-pin',x=>{x.input.pins=[{node:'b',at:[100.001,30.001],path:'pin'}];return x});
  add('grid-pin',x=>{x.input.pins=[{node:'b',at:[100,30],path:'pin'}];return x});
 }
 return out;
}
export function verifyOriginal(c,observation){
 const o=c.args[0],m=observation.value;
 if(observation.error)throw Error(c.name+': '+observation.error);
 if(c.name.endsWith('/offgrid-pin')){if(typeof m!=='string'||!m.includes('off the 1/64 grid'))throw Error(c.name);return}
 if(typeof m==='string')throw Error(c.name+': '+m);
 const origin=m.system.anchors.find(a=>a.id==='@origin');
 if(origin?.position!==0||origin.variable!=='@origin')throw Error(c.name+': origin');
 if(m.system.variables.length!==Object.keys(o.boxes).length+1)throw Error(c.name+': variables');
 if(!o.engine&&[...m.relationOrigins.values(),...m.rowOrigins].some(r=>r.strength==='preferred'||r.origin==='engine'))throw Error(c.name+': source-only');
 const i=o.axis==='x'?0:1;
 for(const p of o.input.pins){
  const a=m.system.anchors.find(a=>a.id===p.path+'#'+o.axis);
  if(a?.position!==p.at[i]-o.boxes[p.node][i+2]/2)throw Error(c.name+': pin');
 }
}
```

### `.cache/test-strength/relation-axis-model/axis-cases.mjs`

<!-- prettier-ignore -->
```text
import assert from 'node:assert/strict';
export const cases=['placed','limited','row-limit','node-limit','zero-limits','model-error','pure-error','pure-none','contradiction','branch','branch-preferred','branch-engine','release','next','pinned-next','priority','settle-offset','settle-order','settle-exhausted','settle-error','settle-contradiction','bounded-seeds','branch-mixed','free-retry','pinned-retry','settle-dependent','settle-stale'];
const q=n=>({numerator:BigInt(n),denominator:1n});
export function run(fn,name,verify=false){
 const search={accepted:[{path:'h'}],subjects:['a','b'],deferrable:false,options:{axis:'x',engine:true,released:new Set(),deferred:new Set(),boxes:{a:[0,0,1,1],b:[2,0,1,1]},authored:[],input:{pins:[],maxRows:17,maxNodes:11}}};
 if(name==='row-limit')delete search.options.input.maxRows;
 if(name==='node-limit')delete search.options.input.maxNodes;
 if(name==='zero-limits')Object.assign(search.options.input,{maxRows:0,maxNodes:0});
 if(name==='pinned-next'||name==='pinned-retry')search.options.input.pins=[{node:'a'}];
 if(name.startsWith('settle'))search.options.released.add('a');
 if(name==='settle-order'||name==='settle-dependent')search.options.released.add('b');
 if(name==='settle-stale'){search.options.released=new Set(['a','b','c']);search.subjects.push('c')}
 const trace=[];let modelCalls=0;let active;
 const model=()=>({system:{variables:[{id:'@origin'},{id:'a'},{id:'b'},...(name==='settle-stale'?[{id:'c'}]:[])]},rows:[]});
 const pt=[q(0),q(96),q(-160),...(name==='settle-stale'?[q(320)]:[])];
 const contradictory={status:'contradictory',proof:{tag:'proof'}};
 const support=()=>name==='branch-mixed'?[{id:'one',path:'one',origin:'engine',strength:'preferred'},{id:'two',path:'two',origin:'authored',strength:'required'}]:name==='priority'?[{id:'engine:z',path:'z',origin:'engine',strength:'preferred'},{id:'engine:b',path:'b',origin:'engine',strength:'preferred'},{id:'engine:a',path:'a',origin:'engine',strength:'preferred'}]:name==='release'?[{id:'engine:a',path:'a',origin:'engine',strength:'preferred'}]:[{id:'h',path:'h',origin:name==='branch-engine'?'engine':'authored',strength:name==='branch'?'required':'preferred'}];
 globalThis.__axisProbe={
  axisModel(o){if(++modelCalls>160)throw Error('probe call budget');active=o;trace.push(['model',o.engine,[...o.released],[...(o.offsets??[])]]);if(name==='model-error'||name==='pure-error'&&!o.engine||name==='settle-error'&&o.offsets)return 'probe model unavailable';return model()},
  mixedInput(){return {graph:{},rows:[]}},
  classifyMixed(g,r,limit){trace.push(['classify',limit]);
   if(name==='free-retry'&&!search.options.released.has('a')||name==='pinned-retry'&&!search.options.released.has('b'))return null;
   if(name==='settle-stale'&&active.offsets?.has('b'))return null;
   if(['limited','row-limit','node-limit','zero-limits','next','pinned-next'].includes(name))return null;
   if(name==='pure-none'&&!active.engine)return null;
   if(['pure-error','pure-none','contradiction','branch','branch-preferred','branch-engine','branch-mixed'].includes(name)&&active.engine)return contradictory;
   if(name==='contradiction')return contradictory;
   if(['release','priority'].includes(name)&&!search.options.released.has('a'))return contradictory;
   if(name==='settle-contradiction'&&active.offsets)return contradictory;
   return name==='bounded-seeds'?{status:'underdetermined',values:[pt,pt]}:{status:'determined',point:pt};},
  nearbyMixedGrid(g,r,seed,limit){trace.push(['grid',limit]);if(name==='bounded-seeds'&&trace.filter(t=>t[0]==='grid').length===1)return null;
   if(active.offsets&&(name==='settle-exhausted'||name==='settle-offset'&&active.offsets.get('a')!==-2))return null;
   if(name==='settle-dependent'&&active.offsets?.size===2&&[...active.offsets.values()].every(d=>d===0))return null;
   const p=structuredClone(pt);if(active.offsets)for(const [id,d]of active.offsets)p[{a:1,b:2,c:3}[id]]=q(64*({a:0,b:2,c:5}[id])+d);return p;},
  supportOf(){return support()},
  deferChoices(s,d,can){trace.push(['defer',can]);return false},
  sourceCertificate(i,h,a,s){return {axis:a,support:s}}
 };
 let observation;try{observation={value:fn(search)}}catch(e){observation={error:e.message}}
 if(verify){
  assert.equal(observation.error,undefined,name);
  const expected=name==='model-error'||['limited','row-limit','node-limit','zero-limits','next','pinned-next','pure-error','pure-none'].includes(name)?'undecided':name==='contradiction'?'contradiction':name.startsWith('branch')?'branch':'placed';
  assert.equal(observation.value.status,expected,name);
  if(name==='placed')assert.deepEqual(observation.value.positions,new Map());
  if(name.startsWith('branch'))assert.equal(observation.value.preferenceConflict,name==='branch-preferred',name);
  if(name==='pinned-retry')assert.deepEqual([...search.options.released],['b']);
  if(name==='settle-dependent')assert.deepEqual(observation.value.positions,new Map([['a',1/64],['b',2]]));
  if(name==='settle-stale')assert.deepEqual(observation.value.positions,new Map([['a',0],['b',-2.5],['c',5]]));
  if(name==='settle-offset')assert.equal(observation.value.positions.get('a'),-2/64);
 }
 return {observation,released:[...search.options.released],trace};
}
```

### `.cache/test-strength/relation-axis-model/probes.mjs`

<!-- prettier-ignore -->
```text
import fs from 'node:fs/promises';
import {isDeepStrictEqual as equal} from 'node:util';
import assert from 'node:assert/strict';
import {root,moduleOf,replaced,observe} from './setup.mjs';
import {cases as modelCases,verifyOriginal} from './model-cases.mjs';
import {cases as axisCases,run} from './axis-cases.mjs';
const report=JSON.parse(await fs.readFile(root+'/mutation.json','utf8'));
const results=[];
for(const [file,data] of Object.entries(report.files)){
 const axis=file.endsWith('stated-axis.ts');
 const cases=axis?axisCases:modelCases();
 const base=await moduleOf(data.source,file,axis);
 const observation=(m,c,verify=false)=>axis?run(m.solveAxis,c,verify):observe(m.axisModel,c.args);
 const originals=cases.map(c=>observation(base,c,true));
 if(!axis)cases.forEach((c,i)=>verifyOriginal(c,originals[i]));
 for(const m of data.mutants.filter(m=>['Survived','NoCoverage'].includes(m.status))){
  const module=await moduleOf(replaced(data.source,m),file,axis);
  const differences=[];let returnChanges=0;
  for(let i=0;i<cases.length;i++){
   const actual=observation(module,cases[i]);
   if(!equal(actual,originals[i])){
    if(!axis||!equal(actual.observation,originals[i].observation))returnChanges++;
    differences.push({case:axis?cases[i]:cases[i].name,original:originals[i],mutated:actual});
   }
  }
  results.push({file,id:m.id,cases:cases.length,differing:differences.length,returnChanges,differences});
 }
}
const replacer=(_,v)=>v instanceof Map?{map:[...v]}:v instanceof Set?{set:[...v]}:typeof v==='bigint'?v.toString()+'n':v;
await fs.writeFile(root+'/probes.json',JSON.stringify(results,replacer,2)+'\n');
for(const x of results)console.log(x.id,x.file.split('/').at(-1),x.differing+'/'+x.cases,'returns',x.returnChanges,x.differences.slice(0,2).map(d=>d.case).join(' '));
```

### `.cache/test-strength/relation-axis-model/replay-report.py`

<!-- prettier-ignore -->
```text
import pathlib,re,subprocess,json
r=pathlib.Path(__file__).parent
report=pathlib.Path('docs/evidence/test-strength/relation-axis-model.md').read_text()
outputs=['counts.json','survivors.json','class-counts.json','coverage-witnesses.json','probes.json']
before={n:json.loads((r/n).read_text()) for n in outputs}
blocks=re.findall(r'### `\.cache/test-strength/relation-axis-model/([^`]+)`\n\n<!-- prettier-ignore -->\n```text\n(.*?)\n```',report,re.S)
assert len(blocks)==7,len(blocks)
for name,body in blocks:
 assert (r/name).read_text().rstrip()==body,name
 if name.endswith('.py')or name=='probes.mjs':(r/('replay-'+name)).write_text(body+'\n')
for name in ['summarize.py','review.py','summarize.py','probes.mjs']:
 result=subprocess.run(['node' if name.endswith('.mjs') else 'python3',str(r/('replay-'+name))],capture_output=True,text=True)
 assert result.returncode==0,result.stdout+result.stderr
for n in outputs:assert before[n]==json.loads((r/n).read_text()),n
print('Report-extracted replay matches counts, classes, witnesses, source/test hashes and probes.')
for p in sorted(pathlib.Path('.cache/test-strength').glob('*/summarize.py')):
 if p.parent.resolve()==r.resolve():continue
 result=subprocess.run(['python3',str(p)],capture_output=True,text=True)
 (r/(p.parent.name+'-after.log')).write_text(result.stdout+result.stderr)
 assert result.returncode==0,p
 assert (r/(p.parent.name+'-before.log')).read_text()==result.stdout+result.stderr,p
print('All previous mutation recounts/provenance checks unchanged.')
review=json.loads((r/'survivors.json').read_text());by={m['id']:m for m in review}
for x in before['probes.json']:
 if by[x['id']]['classification'] not in ['equivalent mutant','message text no test reads']:assert x['differing']>0,x['id']
print('Every non-equivalent/non-message mutant has a distinguishing observation.')
```
