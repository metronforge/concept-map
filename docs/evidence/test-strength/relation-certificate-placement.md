# Certificate checking and relation placement mutation baseline

Fresh relation-group slice, 5 December 2026; report only.

## Results

Source revision: `a9a24e8c89fb4f387808a73104218c12a689b2ac`. Both unit suites ran through
`vitest.all.config.ts`, per-test coverage, four workers, static mutants retained
and a 20,000 ms additional timeout allowance. Ten static mutants were generated.
Initial pass: 881 tests in 119 seconds. External wall time: **697.02 seconds**;
Stryker reported 11 min 35 s internally. Node 24.12.0, Linux, 22 logical CPUs.

| Module                                       | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| -------------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/place-relations.ts`              |     102 |     80 |         2 |       19 |           1 | 80.39% |
| `src/layout/relations/stated-certificate.ts` |     228 |    156 |         0 |       71 |           1 | 68.42% |
| Total                                        |     330 |    236 |         2 |       90 |           2 | 72.12% |

Score is (killed + timed out) / generated. No ignored mutants or errors occurred.
The two placement timeouts are detections, not asserted mismatches. The previous
certificate run had only 130 mutants; the current shape validation expands it to 228. Placement has the same 102 generated mutants as the historical run.
Fresh relation modules increase from nine to **eleven**; groups remain three of
four until axis and model construction are measured. Reviewed undetected mutants
increase from 245 to **337**: 310 survivors and 27 uncovered replacements.
Six earlier parser runner errors remain inconclusive.

## Manual review

| Module      | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ----------- | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Placement   |          4 |              10 |                    0 |              5 |              1 |    20 |
| Certificate |         17 |              55 |                    0 |              0 |              0 |    72 |
| Total       |         21 |              65 |                    0 |              5 |              1 |    92 |

All exact replacements and execution witnesses were reviewed. No new production
bug was demonstrated. Counts describe mutants, not distinct missing tests.

- **Equivalent:** source-shape guards repeat `sameProofSource`; duplicate row
  detection repeats target-slot rejection; the initial same-rank array is
  overwritten by selection. Source-level arguments accompany every equivalent.
- **Untested input:** axis tampering changes only the top-level axis in existing
  tests. Jointly changing the axis and pin-row ids/axes distinguishes four mutants.
  Equality representations of anchors/exact rows distinguish source-row filtering
  and coefficient changes. A feasible pinned chain rejects a forged equality
  proof for a minimum inequality in the original, exposing six survivors.
- **Untested input:** default rank/cross gap boundaries, multi-digit proof weights,
  off-grid rebuild refusal with matching recorded source, and equality duplicates
  with differing reverse markers lack distinguishing inputs. Boxed weights and
  callable rows/sizes are opaque helper inputs; public reachability is not claimed.
- **Missing oracle:** unchanged-box routing calls and origin metadata are unread;
  retry-created unsupported diagnostics are not preserved by assertions. Controlled
  traces distinguish these cases without establishing real drawing changes.
- **Unread message:** the required-routing failure test asserts status and paths,
  while erasing its message still passes. No snapshot-class survivor was found.

The research harness checks **1,626 certificate cases**: 1,600 field partitions,
23 gap/equality/off-grid/forged-proof cases and three opaque values. Ordinary
negative cases and supplemental cases have explicit original expectations;
field substitutions also record harmless changes as characterization results.
Thirty controlled placement cases assert original direction, normalization, pin
selection, hint filtering, retry counts and diagnostic behavior. They are probes,
not new unit tests. All 71 non-equivalent replacements differ in at least one
observation: 1,243 differences across 117,672 comparisons, including traces;
892 change returned values/errors. Three placement equivalents change mock input
traces only; actual consumer code discards those inputs, as the review explains.

Follow-ups should use fast-check for certificate transformations and hint-stage
composition, with MC/DC for compound shape/filter guards. A low raw certificate
score alone cannot separate redundant checks from missing partitions. No threshold,
production code or unit test changed. No affected scorer, drawing, picture or
browser test. Build, typecheck, lint and 723 related fast tests passed (6.93 s).
Full verify is not due in this invocation's iteration 1; the preceding iteration
12 passed it with an explicit 60-second fast-suite budget.

## Reproduction

Run from the repository root with locked dependencies. Save the following scripts
at their named cache paths. These ignored research files retain the full manual
per-mutant list, execution witnesses and probes. Before/after recounts of all 17
previous mutation slices preserve their counts and source/test provenance.
Report-extracted scripts reproduce counts, classes, all 222 hashes, execution
witnesses and every probe observation exactly.

```sh
npm run build
mkdir -p .cache/test-strength/relation-certificate-placement
python3 - <<'PYBASE'
import hashlib,json,pathlib,subprocess
r=pathlib.Path('.cache/test-strength/relation-certificate-placement')
files=[pathlib.Path('src/layout/place-relations.ts'),pathlib.Path('src/layout/relations/stated-certificate.ts'),*sorted(pathlib.Path('test/unit').rglob('*.test.ts'))]
(r/'baseline.json').write_text(json.dumps({
 'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),
 'sourceTestHashes':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}},indent=2)+'\n')
PYBASE
/usr/bin/time -f '%e' -o .cache/test-strength/relation-certificate-placement/time.txt \
  npx stryker run .cache/test-strength/relation-certificate-placement/stryker.config.json
python3 .cache/test-strength/relation-certificate-placement/summarize.py
python3 .cache/test-strength/relation-certificate-placement/review.py
python3 .cache/test-strength/relation-certificate-placement/summarize.py
node .cache/test-strength/relation-certificate-placement/probes.mjs
```

### `.cache/test-strength/relation-certificate-placement/stryker.config.json`

<!-- prettier-ignore -->
```text
{
  "$schema": "./node_modules/@stryker-mutator/core/schema/stryker-schema.json",
  "testRunner": "vitest",
  "mutate": [
    "src/layout/relations/stated-certificate.ts",
    "src/layout/place-relations.ts"
  ],
  "reporters": [
    "clear-text",
    "json"
  ],
  "thresholds": {
    "high": 80,
    "low": 60,
    "break": 0
  },
  "concurrency": 4,
  "timeoutMS": 20000,
  "vitest": {
    "configFile": "vitest.all.config.ts"
  },
  "coverageAnalysis": "perTest",
  "jsonReporter": {
    "fileName": ".cache/test-strength/relation-certificate-placement/mutation.json"
  }
}
```

### `.cache/test-strength/relation-certificate-placement/summarize.py`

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

### `.cache/test-strength/relation-certificate-placement/review.py`

<!-- prettier-ignore -->
```text
"""Manual classifications, after reading exact spans and execution witnesses."""
import json,pathlib
r=pathlib.Path(__file__).parent
reasons={}
def note(ids,kind,reason):
 for i in ids.split():
  assert i not in reasons,i
  reasons[i]=(kind,reason)
E='equivalent mutant';U='untested branch';O='missing oracle';M='message text no test reads'
note('23',U,'The uncovered required-pin fallback path is never omitted in suite inputs; a controlled missing-path pin distinguishes its solver input.')
note('2',U,'Omitted direction reaches this line, but tests do not distinguish its recorded source direction during a contradiction. Empty direction has the same rank axis as down; controlled input traces distinguish the metadata only.')
note('7 9',U,'Rightward lanes require the x-axis padding/order input. Covering relation cases do not distinguish this lane-axis selection; controlled rightward traces do.')
note('25',E,'selectRelations.solve unconditionally replaces input.sameRank from the accepted hints. The mutated initial array is never consumed; only a mock trace changes.')
note('36 41',O,'Covering assertions do not require skipping routing when all coordinates are unchanged. Controlled traces show the extra call; an actual drawing difference is not established here.')
note('47',E,'With absent outcome.dropped the sentinel string maps to undefined. The resulting Set contains only undefined, while the next guard admits only defined hint paths; membership outcomes are unchanged.')
note('48',U,'Earlier dropped same-rank paths become undefined and may be selected again. Existing witnesses omit a distinguishing prior-drop plus later relation selection; the controlled trace checks it.')
note('51 52',U,'Allows constraints with derived origin or absent path into hint selection. Existing witnesses do not distinguish those helper-input partitions; controlled traces do, without establishing public producer reachability.')
note('53',U,'Allows a derived-origin relation into selection. This helper-input partition is absent from distinguishing assertions; controlled dependencies observe the additional hint.')
note('56',U,'Allows stated relations without source paths into selection. A controlled missing-path relation distinguishes it; normal source compilation supplies paths.')
note('69 72',O,'The selected hint still solves, but its origin metadata is erased in later unsupported diagnostics. Covering tests read geometry, paths and reasons, not every origin; controlled selection traces expose it.')
note('58 73',E,'The injected sentinel string has no kind or strength. Actual selectRelations ignores it in required and preferred filters and in its same-rank/relation projection; only the mock input trace changes.')
note('85',U,'No accepted hint plus failed routing is absent from the five execution witnesses. Controlled empty selection preserves the original structured routing failure but the mutant throws on undefined.strength; real reachability is not shown.')
note('91',M,'The required-routing witness asserts structured status and paths but never reads the error message.')
note('98',O,'Retry diagnostics are discarded. The five witnesses do not read a newly unsupported hint from a retry; controlled dependency output distinguishes it. Real retry-producer reachability is not established.')
note('144 143 145 150 148',E,'Source shape checks are repeated by sameProofSource, which rejects null, primitives and callable values against the rebuilt object; bypassing this guard cannot admit a proof.')
note('157',E,'checkMeasurements immediately returns false for null sizes. Removing just the null arm preserves rejection; the object-type arm still rejects primitives and functions.')
note('177 192 194',E,'Metadata string checks are repeated by exact sameOrigin comparisons; ids must also resolve to a rebuilt string key. Remaining guards still check weight text and row kind. Malformed metadata remains rejected.')
note('180',E,'Duplicate kind/id/reverse rows address the same target slot, whose second assignment is rejected by target[k] !== zero. No mutation removes that later guard at the same time.')
note('193',E,'Weakening fresh-and-fields to fresh-or-fields changes only metadata and duplicate prechecks; sameOrigin and target-slot uniqueness still reject both partitions.')
note('210',E,'sameOrigin independently compares each row axis to its rebuilt origin axis, which is the certificate axis. The earlier duplicate comparison is redundant.')
note('241',E,'checkMixedContradiction reads linear terms and constant, never row.kind. The erased internal linear tag has no consumer here.')
note('269 271',E,'rebuild sets engine:false. Its authored and structural builders exclude preferred groups and conditional padding, so no rebuilt origin can have conditional tier.')
note('324',E,'Index zero belongs to the synthetic @origin anchor, which has no relationOrigins entry and fails sameOrigin. Every admissible row index is positive, so <0 and <=0 agree on accepted rows.')
note('323',E,'A missing row has index -1 and target[-1] is undefined, which differs from the zero singleton. The remaining target-slot guard therefore already rejects it.')
note('115',U,'The suite omits boxed text weights. Other metadata checks are redundant, but bypassing isText admits a boxed canonical weight; an opaque helper-input probe distinguishes it.')
note('130 131 133 141',U,'Existing axis-z tampering leaves old row ids and axes. Jointly changing certificate axis and pin-row ids/axes to z bypasses the damaged guard and changes rejection; the original still rejects it.')
note('152 153 154 159',U,'The suite omits callable sizes records carrying all correct enumerable size keys. checkMeasurements accepts those keys if the object-shape guard is bypassed; an opaque input probe distinguishes this.')
note('162',U,'Rows-null and rows-undefined are missing shape partitions. The changed conjunction reads .length before rejecting and throws; original rejection is false.')
note('171',U,'Null rows are covered but callable rows with copied valid fields are not. Removing the typeof check admits a callable row; original rejection remains false.')
note('181 183 184 185 186 187 188 189 190 191 195',U,'Existing kind tampering targets a bound row, where later indexing also rejects it. Tampering a linear equality row kind distinguishes this guard change; original shape rejection remains false.')
note('203',U,'Reverse-marker tampering on a linear equality row is absent. Equality indexing ignores reverse, so removing its shape guard changes the verdict on this input partition.')
note('216 217 218',U,'Existing default-gap witnesses do not put a pinned evenly spaced chain at a distinguishing rank/cross minimum. Unequal-gap probes on both axes and directions distinguish the rebuilt row constants.')
note('223 225 227 229 297 299',U,'No test supplies equality weights for a minimum inequality. These replacements can admit a forged proof for a feasible pinned chain; an independently feasible minimum-gap probe is rejected by the original.')
note('224 226 228 230 231 232 233 236 242 243 298 300 301 302 303 305',U,'Suite producers mostly use bound rows for anchors and exact differences. Valid alternative equality-row certificates exercise the missing source-row/index/term input partitions and distinguish this replacement.')
note('293 295 296',U,'The rebuild-refusal arm is uncovered: stale-source probes reject earlier. Updating recorded source to an off-grid pin reaches that arm; original rejects, mutants throw or accept.')
note('326',U,'Exact duplicate rows are covered, but equality rows with different reverse markers address the same slot and pass the fresh-key check. Removing the second uniqueness check changes rejection.')
note('105 112',U,'Malformed trailing weight text is absent. The probe changes rejection into acceptance or a BigInt exception; original returns false.')
note('109',U,'Valid multi-digit numerator weights are absent. Scaling all proof weights by ten preserves its independent sum, but the changed regex rejects the valid certificate.')
review=json.loads((r/'review-candidates.json').read_text())
assert {m['id'] for m in review}==reasons.keys(),({m['id'] for m in review}-reasons.keys(),reasons.keys()-{m['id'] for m in review})
for m in review:m['classification'],m['reason']=reasons[m['id']]
(r/'survivors.json').write_text(json.dumps(review,indent=2)+'\n')
```

### `.cache/test-strength/relation-certificate-placement/setup.mjs`

<!-- prettier-ignore -->
```text
import fs from 'node:fs/promises';
import ts from 'typescript';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export const root='.cache/test-strength/relation-certificate-placement';
export async function moduleOf(source,file,mock=false){
 let js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
 if(mock) js=js.replace(/import \{ ([^}]+) \}[^;]+;/g,(statement,names)=>{
  const list=names.split(',').map(n=>n.trim());
  const mocks=['problemGraph','routeAligned','lanesOf','grownLanes','selectRelations','createRouteInspector'];
  return list.every(n=>mocks.includes(n))?list.map(n=>`const ${n}=(...args)=>globalThis.__placementProbe.${n}(...args);`).join('\n'):statement;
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

### `.cache/test-strength/relation-certificate-placement/certificate-cases.mjs`

<!-- prettier-ignore -->
```text
import {placeStated} from '../../../dist/layout/relations/stated-solve.js';
import {checkStatedCertificate} from '../../../dist/layout/relations/stated-certificate.js';
import assert from 'node:assert/strict';
export function cases(){
 const out=[];
 for(const axis of ['x','y'])for(const kind of ['relation','align','between','equalSpacing']){
  const input={boxes:{a:[0,0,2,4],b:[10,10,4,2],c:[20,20,6,6]},direction:axis==='x'?'right':'down',lanes:[],pins:[{node:'a',at:[1,2],path:'pin.a'},{node:'b',at:[12,11],path:'pin.b'},{node:'c',at:[23,23],path:'pin.c'}],sameRank:[],rankGap:32,crossGap:64};
  const h={relation:{node:'b',of:'a',side:axis==='x'?'left':'above',gap:24,exact:false},align:{nodes:['a','b'],same:axis,anchor:'centre'},between:{node:'b',of:['a','c'],at:[1,3],axes:[axis]},equalSpacing:{nodes:['a','b','c'],axis}}[kind];
  const hints=[{kind,...h,path:'hint',strength:'required',origin:'stated'}];
  const result=placeStated(input,hints);assert.equal(result.status,'contradiction');
  const cert=result.certificate;
  const add=(name,i,c,expected=false)=>{assert.equal(checkStatedCertificate(i,hints,c),expected,name);out.push({name:axis+'/'+kind+'/'+name,args:structuredClone([i,hints,c]),expected})};
  add('valid',input,cert,true);
  for(const value of [null,undefined,3,'x',[],{},true]) add('certificate-'+String(value),input,value);
  for(const key of ['model','axis','source','sizes','rows'])for(const value of [null,undefined,3,'x',[],{}]) add(key+'-'+String(value),input,{...cert,[key]:value},key==='axis'&&value===axis);
  for(const key of ['id','path','role','origin','tier','strength','kind','reverse','axis','weight'])for(const value of [null,undefined,3,'x',[],{},false,true,'bound','equality','conditional','0/1','1/00','01/1','-0/1','1/1\n']){
   const c=structuredClone(cert);c.rows[0][key]=value;
   const expected=checkStatedCertificate(input,hints,c); // Record; special harmless field changes are not assumed invalid.
   out.push({name:axis+'/'+kind+'/'+key+'-'+JSON.stringify(value),args:[structuredClone(input),structuredClone(hints),c],expected});
  }
  const duplicate=structuredClone(cert);duplicate.rows.push({...duplicate.rows[0]});add('duplicate',input,duplicate);
  const offgrid=structuredClone(input);offgrid.pins[0].at[axis==='x'?0:1]+=1/128;add('offgrid-pin',offgrid,cert);
 }
 return out;
}
```

### `.cache/test-strength/relation-certificate-placement/extra-cases.mjs`

<!-- prettier-ignore -->
```text
import assert from 'node:assert/strict';
import {placeStated} from '../../../dist/layout/relations/stated-solve.js';
import {checkStatedCertificate} from '../../../dist/layout/relations/stated-certificate.js';
import {sourceCertificate,proofSource} from '../../../dist/layout/relations/stated-proof-source.js';
import {statedRows} from '../../../dist/layout/relations/stated-rows.js';
import {axisModel} from '../../../dist/layout/relations/stated-model.js';
export function extras(){
 const out=[];
 const add=(name,input,hints,cert,expected)=>{assert.equal(checkStatedCertificate(input,hints,cert),expected,name);out.push({name,args:[input,hints,cert],expected})};
 const input=()=>({boxes:{a:[0,0,2,2],b:[10,10,2,2],c:[20,20,2,2]},direction:'down',lanes:[],pins:[{node:'a',at:[1,1],path:'pin.a'},{node:'b',at:[11,11],path:'pin.b'},{node:'c',at:[21,21],path:'pin.c'}],sameRank:[],rankGap:4,crossGap:32});
 const hard=h=>({...h,path:'hint',strength:'required',origin:'stated'});
 for(const direction of ['down','right'])for(const axis of ['x','y'])for(const swap of [false,true]){
  const i=input();i.direction=direction;if(swap)[i.rankGap,i.crossGap]=[i.crossGap,i.rankGap];
  const hints=[hard({kind:'equalSpacing',nodes:['a','b','c'],axis})];const r=placeStated(i,hints);
  if(r.status==='contradiction')add(`default-gap/${direction}/${axis}/${swap}`,i,hints,r.certificate,true);
 }
 for(const axis of ['x','y'])for(const exact of [false,true]){
  const i=input(),hints=[hard({kind:'relation',node:'b',of:'a',side:axis==='x'?'left':'above',gap:4,exact})];
  const r=placeStated(i,hints);assert.equal(r.status,'contradiction');
  const c=structuredClone(r.certificate);
  // Anchors and exact difference rows also have an equality representation.
  for(const row of c.rows)if(row.role==='pin'||exact){row.kind='equality';if(row.reverse){row.weight='-'+row.weight;delete row.reverse}}
  add(`equality-representation/${axis}/${exact}`,i,hints,c,true);
  const scaled=structuredClone(c);for(const row of scaled.rows){const [p,q]=row.weight.split('/');row.weight=`${BigInt(p)*10n}/${q}`}add(`scaled-weights/${axis}/${exact}`,i,hints,scaled,true);
  const duplicate=structuredClone(c);duplicate.rows.push({...duplicate.rows[0],reverse:true});add(`equality-duplicate/${axis}/${exact}`,i,hints,duplicate,false);
  const offgrid=structuredClone(i);offgrid.pins[0].at[axis==='x'?0:1]+=1/128;
  const stale=structuredClone(c);stale.source=proofSource(offgrid,hints);add(`rebuilt-offgrid/${axis}/${exact}`,offgrid,hints,stale,false);
 }
 {
  const i=input();i.pins=[{node:'a',at:[1,1],path:'first'},{node:'a',at:[1,3],path:'second'}];
  const r=placeStated(i,[]);assert.equal(r.status,'contradiction');assert.equal(r.certificate.axis,'y');
  const c=structuredClone(r.certificate);c.axis='z';for(const row of c.rows){row.axis='z';row.id=row.id.replace(/#y$/,'#z')}
  add('joint-invalid-axis',i,[],c,false);
 }
 for(const axis of ['x','y']){
  const i=input(),hints=[hard({kind:'relation',node:'b',of:'a',side:axis==='x'?'right':'below',gap:4,exact:false})];
  const sizes=new Map(Object.entries(i.boxes).map(([id,b])=>[id,b.slice(2)]));
  const model=axisModel({input:i,boxes:i.boxes,axis,authored:hints.flatMap(h=>statedRows(h,sizes,()=>4)),released:new Set(),deferred:new Set(),engine:false});
  const row=(id,weight)=>({...model.relationOrigins.get(id),id,kind:'equality',weight});
  const cert=sourceCertificate(i,hints,axis,[row('hint#0','-1/1'),row('pin.a#'+axis,'-1/1'),row('pin.b#'+axis,'1/1')]);
  add('minimum-is-not-equality/'+axis,i,hints,cert,false);
 }
 return out;
}
```

### `.cache/test-strength/relation-certificate-placement/opaque-cases.mjs`

<!-- prettier-ignore -->
```text
import assert from 'node:assert/strict';
import {extras} from './extra-cases.mjs';
import {checkStatedCertificate} from '../../../dist/layout/relations/stated-certificate.js';
export function opaqueCases(){
 const valid=extras().find(c=>c.expected===true);const out=[];
 for(const kind of ['boxed-weight','callable-row','callable-sizes']){
  const [i,h,c]=structuredClone(valid.args);
  if(kind==='boxed-weight') c.rows[0].weight=new String(c.rows[0].weight);
  if(kind==='callable-row') c.rows[0]=Object.assign(function row(){},c.rows[0]);
  if(kind==='callable-sizes') c.sizes=Object.assign(function sizes(){},c.sizes);
  assert.equal(checkStatedCertificate(i,h,c),false,kind);
  out.push({name:kind,args:[i,h,c],expected:false});
 }
 return out;
}
```

### `.cache/test-strength/relation-certificate-placement/placement-cases.mjs`

<!-- prettier-ignore -->
```text
import assert from 'node:assert/strict';
export const cases=[];
for(const direction of [undefined,'down','right'])for(const mode of ['unchanged','move','retry','required-failure','empty-failure'])for(const prior of [false,true])cases.push({direction,mode,prior});
export function run(fn,o,verify=false){
 const traces=[];let selects=0;
 const required={kind:'align',nodes:['a','b'],same:'x',strength:'required',origin:'stated',path:'required'};
 const preferred={kind:'relation',node:'b',of:'a',side:'right',gap:8,strength:'preferred',origin:'stated',path:'preferred'};
 const constraints=[{kind:'pin',node:'a',position:[2,3],strength:'required',origin:'stated'}, {kind:'pin',node:'b',position:[7,9],strength:'preferred',origin:'stated',path:'sketch'},required,preferred,{kind:'sameRank',nodes:['a','b'],strength:'preferred',origin:'stated',path:'old-group'},{kind:'sameRank',nodes:['a','b'],strength:'required',origin:'stated',path:'group'},{...preferred,path:undefined},{...preferred,path:'derived',origin:'derived'}];
 const outcome={kind:'placed',unsupported:['previous'],result:{nodes:{a:[0.002,0.004,4.001,6.001],b:[10,20,4,6]},edges:{},lanes:{}},...(o.prior?{dropped:[{path:'old-group',reason:'unsupported'}]}:{})};
 const trace=(name,args)=>traces.push({name,args:structuredClone(args)});
 globalThis.__placementProbe={
  problemGraph(...args){trace('graph',args);return {id:'graph'}},
  lanesOf(...args){trace('lanes',args);return []},
  grownLanes(...args){trace('grown',args);return {}},
  createRouteInspector(...args){trace('inspect',args);return undefined},
  selectRelations(input,hints){
   if(++selects>5)throw Error('probe retry limit');trace('select',[input,hints]);
   const accepted=o.mode==='empty-failure'?[]:hints.filter(h=>h.path==='required'||h.path==='preferred');
   const boxes=structuredClone(outcome.result.nodes);
   if(o.mode!=='unchanged') boxes.b[0]+=1;
   return {boxes,accepted,unsupported:selects===1?[{path:'selection-note'}]:[{path:'retry-note'}]};
  },
  routeAligned(...args){trace('route',args.filter(x=>typeof x!=='function'));return {result:{...outcome.result,nodes:args[2]},conflicts:o.mode==='empty-failure'||o.mode==='required-failure'||(o.mode==='retry'&&selects===1)?['blocked']:[]}},
 };
 let observation;
 try{observation={value:fn({direction:o.direction},{constraints},structuredClone(outcome),{id:'measurer'},{id:'refinement'})}}catch(e){observation={error:e.message,data:e.data}}
 if(verify){
  assert.equal(selects,(o.mode==='retry'||o.mode==='required-failure')?2:1);
  const input=traces.find(t=>t.name==='select').args[0];
  assert.equal(input.direction,o.direction??'down');assert.deepEqual(input.pins,[{node:'a',at:[2,3],path:'pin'}]);assert.deepEqual(input.boxes.a,[0,0,4+1/64,6+1/64]);
  const hints=traces.find(t=>t.name==='select').args[1];assert.deepEqual(hints.map(h=>h.path),o.prior?['required','preferred','group']:['required','preferred','old-group','group']);
  if(o.mode==='required-failure'||o.mode==='empty-failure')assert.equal(observation.data.status,'routing');
  else{assert.deepEqual(observation.value.unsupported,['previous']);assert.equal(observation.value.dropped[0].path,o.prior?'old-group':'selection-note');if(o.mode==='retry')assert.equal(observation.value.dropped.at(-1).path,'retry-note')}
 }
 return {observation,traces};
}
```

### `.cache/test-strength/relation-certificate-placement/probes.mjs`

<!-- prettier-ignore -->
```text
import fs from 'node:fs/promises';
import {isDeepStrictEqual as equal} from 'node:util';
import assert from 'node:assert/strict';
import {root,moduleOf,replaced,observe} from './setup.mjs';
import {opaqueCases} from './opaque-cases.mjs';
import {extras} from './extra-cases.mjs';
import {cases as certificateCases} from './certificate-cases.mjs';
import {cases as placementCases,run} from './placement-cases.mjs';
const report=JSON.parse(await fs.readFile(root+'/mutation.json','utf8'));
const results=[];
for(const [file,data]of Object.entries(report.files)){
 const certificate=file.endsWith('stated-certificate.ts');
 const base=await moduleOf(data.source,file,!certificate);
 const cases=certificate?[...certificateCases(),...extras(),...opaqueCases()]:placementCases;
 const observeCase=(m,c,verify=false)=>certificate?(()=>{try{return {value:m.checkStatedCertificate(...c.args)}}catch(e){return {error:e.message,name:e.name,data:e.data}}})():run(m.placeRelations,c,verify);
 const originals=cases.map(c=>observeCase(base,c,true));
 if(certificate)cases.forEach((c,i)=>assert.deepEqual(originals[i],{value:c.expected},c.name));
 for(const mutant of data.mutants.filter(m=>['Survived','NoCoverage'].includes(m.status))){
  const module=await moduleOf(replaced(data.source,mutant),file,!certificate);
  const differences=[];let returnChanges=0;
  for(let i=0;i<cases.length;i++){
   const actual=observeCase(module,cases[i]);
   if(!equal(actual,originals[i])){
    if(certificate||!equal(actual.observation,originals[i].observation))returnChanges++;
    differences.push({case:certificate?cases[i].name:cases[i],original:originals[i],mutated:actual});
   }
  }
  results.push({file,id:mutant.id,cases:cases.length,differing:differences.length,returnChanges,differences});
 }
}
await fs.writeFile(root+'/probes.json',JSON.stringify(results,null,2)+'\n');
for(const x of results)console.log(x.id,x.file.split('/').at(-1),x.differing+'/'+x.cases,'return changes',x.returnChanges,x.differences.slice(0,2).map(d=>JSON.stringify(d.case)).join(' '));
```
