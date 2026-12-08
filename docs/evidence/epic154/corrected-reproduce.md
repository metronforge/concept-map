# Reproduce the corrected PR schedule

Extract the text and Python blocks to `/tmp/154-revised-input.tsv` and
`/tmp/154-revised.py`. Run `python3 /tmp/154-revised.py /tmp/154-revised-input.tsv`.
The output includes the technical and resource-induced graph (technical
predecessors plus prior occupants of the allocated lanes), early and late
start/finish for both graphs, all scenario starts, resource assignments,
and buffered starts. The sensitivity rows give candidate chains, feeding
groups and targets, sizes and buffered controlling chains. The validation
uses exact integer task durations and explicitly checks per-tick capacity,
merge ancestry, coverage, acyclicity and an independent CPM relaxation.

```text
# Change|issues|roles|duration|allowance|accepted predecessor changes|scope
F|318|I+F|4|3|-|Neutral immutable ledger, trusted constructor and scope only
B|162|I|3|3|-|Compositional budget and cancellation primitives
O|164|Q|4|3|-|Independent source, geometry and exact oracles and corpus
P|325|I|3|2|F,B|Neutral internal proofs and independently callable verifier
T|319|I+F|4|3|F,B|Atomic groups, arbitrary withdrawal and rollback
M|322|I|5|4|F,B|Offline shared affine/mixed producer with existing kernels
L|321,299|I+F|4|4|P,V,T|Logical scopes and original-frame coverage
K|320,219|I|4|4|T|Policy adapter, mandatory-before-preferred, no production switch
G|324|I|4|3|T,P,V|Scoped lattice and invalidation
D|323|I|3|3|M,P,V|Objective producer plus independent bound checker
N|326|Q|3|2|M,B|Resource and representation envelope measurements
I0|318|I+F|4|3|L,K|One shadow source-to-model flow, no production switch
E0|318,320,321,325|I+F|3|3|I0,O,P,V|Admit qualified difference-only graph slice; keep other slices on existing paths
E1|318,320,321,322,323,324,325|I+F|4|4|E0,G,D,N,M|Admit independently qualified mixed, lattice and objective capability slices
X|322,326|I+F|3|3|E1|Retire redundant paths after exact caller/parity evidence
Z|325,327|Q|2|2|X|Exact-main evidence, status compatibility report and final disposition
```

```python
from collections import defaultdict
from math import ceil, sqrt
from pathlib import Path
import sys

rows={}
for line in Path(sys.argv[1]).read_text().splitlines():
    if not line or line.startswith("#"): continue
    k,issues,role,d,u,pre,scope=line.split("|")
    rows[k]=(role.split("+"),int(d),int(u),[] if pre=="-" else pre.split(","))

def model(strategy,shared=False):
    jobs={}
    gates={}
    def add(k,roles,d,u,pre=()):
        assert k not in jobs
        if shared and set(roles)&set("QRA"): roles=roles+["H"]
        jobs[k]=(roles,d,u,set(pre))
    independent=strategy=="independent"
    groups=[["F","B","O"],["P","V","T","M"],["L","K","G","D","N","I0","C1"],["E0","E1","X","Z"]]
    def pr(k,roles,d,u,parents,qual=()):
        add(k,roles,d,u,parents)
        prev=k
        for name,rr,dd,uu in qual:
            add(name,rr,dd,uu,[prev])
            prev=name
        add(k+".ci",["C"],1,1,[prev])
        add(k+".review",["R"],1,1,[k+".ci"])
        add(k+".merge",["A","C"],1,2,[k+".review"])
        gates[k]=k+".merge"
    for k,(role,d,u,pre) in rows.items():
        parents=[gates[a] for a in pre]
        qual=[]
        if k=="P" and not independent: qual=[("V",["Q"],3,2)]
        if k=="E0": qual=[("C0",["Q","C"],2,2)]
        if k=="E1":
            qual=[("C2",["Q","C"],4,4)] if independent else [
                ("C1",["Q","C"],3,3),("C2",["Q","C"],4,4)]
            if independent: parents.append(gates["C1"])
        if k=="X": qual=[("C3",["Q","C"],3,3)]
        pr(k,role,d,u,parents,qual)
        if k=="P":
            if independent: pr("V",["Q"],3,2,[gates["P"]])
            else: gates["V"]=gates["P"]
        if k=="I0" and independent:
            pr("C1",["Q","C"],3,3,[gates[a] for a in ("I0","G","D","N")])
    if strategy=="grouped":
        # Legal grouped-release comparator: retain every PR's own acceptance.
        # Group gates hold only release into the next phase, never substitute for merges.
        for group,next_group in zip(groups,groups[1:]):
            prior={gates[k] for k in group if k in gates}
            for k in next_group:
                if k in gates: jobs[k][3].update(prior)
    return jobs,gates

def topo(p):
    done=[]
    remaining=set(p)
    while remaining:
        ready=sorted(k for k in remaining if p[k]<=set(done))
        assert ready,("cycle",remaining)
        done.extend(ready)
        remaining.difference_update(ready)
    return done

def timings(p,d,lag={}):
    order=topo(p)
    es={}
    out={k:[] for k in p}
    for k in order:
        es[k]=max((es[a]+d[a]+lag.get((a,k),0) for a in p[k]),default=0)
        for a in p[k]: out[a].append(k)
    end=max(es[k]+d[k] for k in p)
    ls={}
    for k in reversed(order):
        ls[k]=min((ls[b]-lag.get((k,b),0) for b in out[k]),default=end)-d[k]
    return es,ls,end,out

def chains(p,d,lag={},n=8):
    _,_,_,out=timings(p,d,lag)
    work={}
    for k in topo(p):
        picks=[(w+d[k]+lag.get((a,k),0),path+(k,)) for a in p[k] for w,path in work[a]]
        work[k]=sorted(picks or [(d[k],(k,))],key=lambda v:(-v[0],v[1]))[:n]
    return sorted((v for k in p if not out[k] for v in work[k]),key=lambda v:(-v[0],v[1]))[:n]

def level(j,n):
    d={k:v[1] for k,v in j.items()}
    p={k:set(v[3]) for k,v in j.items()}
    _,ls,lower,_=timings(p,d)
    augmented={k:set(v) for k,v in p.items()}
    lanes={r:[(0,None)]*(n if r=="I" else 1) for r in "IFQRACH"}
    assigned={}; starts={}; ends={}
    while len(ends)<len(p):
        ready=[k for k in p if k not in ends and p[k]<=ends.keys()]
        def lanes_for(k):
            return [(r,min(range(len(lanes[r])),key=lambda i:(lanes[r][i][0],i))) for r in j[k][0]]
        def start(k):
            return max([0]+[ends[a] for a in p[k]]+[lanes[r][i][0] for r,i in lanes_for(k)])
        k=min(ready,key=lambda k:(start(k),ls[k],k))
        starts[k]=start(k); ends[k]=starts[k]+d[k]
        assigned[k]=[]
        for r,i in lanes_for(k):
            _,prev=lanes[r][i]
            if prev: augmented[k].add(prev)
            assigned[k].append((r,i,prev))
            lanes[r][i]=(ends[k],k)
    assert starts==timings(augmented,d)[0]
    return p,augmented,assigned,d,lower

def validate(j,p,d,assign,n,es,lag={}):
    used=defaultdict(set)
    assert es.keys()==j.keys()==assign.keys()
    for k in j:
        assert all(es[k]>=es[a]+d[a]+lag.get((a,k),0) for a in p[k])
        assert sorted(r for r,_,_ in assign[k])==sorted(j[k][0])
        for r,i,prev in assign[k]:
            assert i<(n if r=="I" else 1)
            ticks=set(range(es[k],es[k]+d[k]))
            assert not used[r,i]&ticks
            used[r,i]|=ticks
    return {r:sum(len(t) for (role,_),t in used.items() if r==role) for r in "IFQRACH"}

def buffers(p,d,j,chain,mode):
    pos={k:i for i,k in enumerate(chain)}
    _,_,_,out=timings(p,d)
    # Allocate each off-chain activity's allowance once, to its earliest
    # directly reachable chain junction through off-chain vertices.
    reaches={}
    groups=defaultdict(set)
    for k in reversed(topo(p)):
        if k in pos: reaches[k]={k}
        else:
            reaches[k]=set().union(*(reaches[b] for b in out[k]))
            assert reaches[k]
            groups[min(reaches[k],key=pos.get)].add(k)
    assert len(chain)+sum(map(len,groups.values()))==len(p)
    def size(xs):
        u=[j[k][2] for k in xs]
        return ceil(sum(u)/2),ceil(sqrt(sum(x*x for x in u)))
    # One resource-free reserve node per disjoint group. It waits on the
    # group and signals every relevant junction. The original crossing
    # edges stay in place. A path can traverse a reserve node only once.
    bp={k:set(v) for k,v in p.items()}
    bj=dict(j)
    bd=dict(d)
    ba={}
    targets=defaultdict(set)
    for k in p:
        if k not in pos:
            g=min(reaches[k],key=pos.get)
            targets[g].update(reaches[k])
    for g,items in groups.items():
        key="feed."+g
        bp[key]=set(items)
        u=max(size(items)) if mode=="hybrid" else size(items)[1]
        bd[key]=u
        bj[key]=([],u,0,set(items))
        ba[key]=[]
        for b in targets[g]:
            bp[b].add(key)
    for b in chain:
        for a in p[b]-pos.keys():
            assert a in bp[b]
            assert "feed."+min(reaches[a],key=pos.get) in bp[b]
    pb=max(size(chain)) if mode=="hybrid" else size(chain)[1]
    return groups,targets,bp,bd,bj,ba,pb

def independent_check(j,p,d,gates):
    es,ls,end,_=timings(p,d)
    forward=dict(d)
    backward=dict(d)
    for _ in p:
        forward={k:max([d[k]]+[forward[a]+d[k] for a in p[k]]) for k in p}
        backward={k:max([d[k]]+[backward[b]+d[k] for b in p if k in p[b]]) for k in p}
    assert all(forward[k]==es[k]+d[k] and end-backward[k]==ls[k] for k in p)
    ancestors={}
    for k in topo(p):
        ancestors[k]=p[k]|set().union(*(ancestors[a] for a in p[k]))
    for k,gate in gates.items():
        owner=gate.split(".")[0]
        assert {owner+".ci",owner+".review",k} <= ancestors[gate]
        assert all("." not in a or a.endswith(".merge") for a in p[owner])
    for k,(_,_,_,pre) in rows.items():
        assert all(gates[a] in p[k] for a in pre)
    assert {"K.merge","L.merge"}<=p["I0"]
    assert {"I0.merge","O.merge"}<=p["E0"]
    assert {"G.merge","D.merge","N.merge","E0.merge"}<=p["E1"]

assert timings({"a":set(),"b":set(),"z":{"a","b"}},{"a":2,"b":3,"z":1})[:3]==(
    {"a":0,"b":0,"z":3},{"z":3,"b":0,"a":1},4)
for strategy in ("grouped","independent","hybrid"):
    for n,shared in [(1,False),(2,False),(3,False),(2,True)]:
        j,gates=model(strategy,shared)
        p,a,assigned,d,lower=level(j,n)
        independent_check(j,p,d,gates)
        tes,tls,_,_=timings(p,d)
        es,ls,end,_=timings(a,d)
        uses=validate(j,a,d,assigned,n,es)
        candidates=chains(a,d)
        basechain=candidates[0][1]
        assert candidates[0][0]==end
        groups,targets,bp,bd,bj,ba,pb=buffers(a,d,j,basechain,"hybrid")
        bes,bls,bend,_=timings(bp,bd)
        validate(bj,bp,bd,{**assigned,**ba},n,bes)
        resource_bound=max([lower]+[ceil(uses[r]/(n if r=="I" else 1)) for r in uses])
        assert resource_bound<=end
        print(strategy,n,"shared" if shared else "dedicated","activities",len(j),"CPM",lower,
              "lower bound",resource_bound,"unbuffered",end,"pre-reserve",bend,"PB",pb,"finish",bend+pb)
        print("UTIL", " ".join(f"{r}:{u}/{end*(n if r=='I' else 1)}" for r,u in uses.items() if u))
        print("TECH",charts:=chains(p,d,n=2))
        print("CHAINS",candidates[:4])
        if strategy=="hybrid":
            for w,ch in candidates[:4]:
                if w<end-1: continue
                for mode in ("hybrid","rss"):
                    gs,ts,pp,dd,jj,aa,pj=buffers(a,d,j,ch,mode)
                    bs,_,be,_=timings(pp,dd)
                    validate(jj,pp,dd,{**assigned,**aa},n,bs)
                    print("SENSITIVITY",mode,w,ch,"finish",be,pj,be+pj,
                          "groups",sorted((k,sorted(v)) for k,v in gs.items()),
                          "reserves",sorted((g,dd["feed."+g],sorted(ts[g])) for g in gs),"controlling",chains(pp,dd,n=1)[0])
        for k in sorted(j,key=lambda x:(es[x],x)):
            print(k,"pre",",".join(sorted(p[k])) or "-","tech",tes[k],tes[k]+d[k],tls[k],tls[k]+d[k],
                  "level",es[k],es[k]+d[k],ls[k],ls[k]+d[k],"protected",bes[k],bes[k]+d[k],
                  "lane",",".join(f"{r}{i+1}:{v or '-'}" for r,i,v in assigned[k]))
```
