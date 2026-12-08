# Reproduce the epic154 calculation

Historical calculation at `a04d737`. Use the [corrected execution model](corrected.md)
for current work release and scheduling. The previous results apply only to
its original activity and barrier assumptions.

Extract the fenced text in [inputs](inputs.md#machine-readable-inputs) and
the Python below to temporary files. Then run
`python3 /tmp/ep154-schedule.py /tmp/ep154-input.txt`. It uses Python
standard library only. No changes to a repository checker are required.

```python
from collections import defaultdict
from itertools import combinations
from math import ceil, sqrt
from pathlib import Path
import sys

data={}
for line in Path(sys.argv[1]).read_text().splitlines():
    if not line or line.startswith("#"): continue
    k,issues,roles,d,s,p,work,done=line.split("|")
    data[k]=(int(d),int(s),roles.split("+"),{} if p=="-" else dict(x.split(":",1) for x in p.split(";")),issues,work,done)
P={k:set(v[3]) for k,v in data.items()}
D={k:v[0] for k,v in data.items()}
S={k:v[1] for k,v in data.items()}
def cpm(p,d,lag={}):
    es={}; ef={}; pending=set(p)
    while pending:
        ready=sorted(k for k in pending if p[k]<=ef.keys())
        assert ready,"cycle or unknown predecessor"
        for k in ready:
            es[k]=max((ef[a]+lag.get((a,k),0) for a in p[k]),default=0)
            ef[k]=es[k]+d[k]
            pending.remove(k)
    end=max(ef.values()); lf={}; ls={}
    for k in reversed(es):
        lf[k]=min((ls[b]-lag.get((k,b),0) for b in p if k in p[b]),default=end)
        ls[k]=lf[k]-d[k]
    return es,ef,ls,lf,end
def paths(p,d,lag={},count=4):
    top={}
    for k in cpm(p,d,lag)[0]:
        opts=[(d[k],(k,))] if not p[k] else [
            (w+d[k]+lag.get((a,k),0),path+(k,)) for a in p[k] for w,path in top[a]]
        top[k]=sorted(opts,key=lambda v:(-v[0],v[1]))[:count]
    return sorted((v for k,rows in top.items() if not any(k in a for a in p.values()) for v in rows),
                  key=lambda v:(-v[0],v[1]))[:count]
def schedule(n,d,priority):
    lanes={r:[(0,None)]*(n if r=="I" else 1) for r in "IFQRAC"}
    use={}; ends={}; edges={k:set(v) for k,v in P.items()}; actual={}
    todo=set(P)
    while todo:
        def choice(k):
            return tuple(min((end,i) for i,(end,_) in enumerate(lanes[r])) for r in data[k][2])
        ready=[k for k in todo if P[k]<=ends.keys()]
        def start(k):
            return max([0]+[ends[x] for x in P[k]]+[v[0] for v in choice(k)])
        k=min(ready,key=lambda k:(start(k), priority[k],k))
        st=start(k); ends[k]=st+d[k]; actual[k]=st
        use[k]=[]
        for r,(_,i) in zip(data[k][2],choice(k)):
            _,prev=lanes[r][i]
            if prev: edges[k].add(prev)
            use[k].append((r,i,prev))
            lanes[r][i]=(ends[k],k)
        todo.remove(k)
    assert cpm(edges,d)[0]==actual
    return edges,use,actual
def validate(p,d,es,use,n,lag={}):
    occupancy=defaultdict(set)
    for k in p:
        assert all(es[k]>=es[a]+d[a]+lag.get((a,k),0) for a in p[k])
        for r,i,_ in use[k]:
            assert 0<=i<(n if r=="I" else 1)
            for t in range(es[k],es[k]+d[k]):
                assert t not in occupancy[r,i],(k,r,i,t)
                occupancy[r,i].add(t)
    return {r:sum(len(v) for (role,_),v in occupancy.items() if role==r) for r in "IFQRAC"}
def buffers(p,chain):
    pos={k:i for i,k in enumerate(chain)}
    groups=defaultdict(list)
    join={}
    for k in reversed(cpm(p,D)[0]):
        if k in pos: join[k]=pos[k]
        else:
            join[k]=min(join[x] for x in p if k in p[x])
            groups[chain[join[k]]].append(k)
    def size(xs):
        return ceil(sum(S[x] for x in xs)/2),ceil(sqrt(sum(S[x]**2 for x in xs)))
    lag={}
    for j,group in groups.items():
        for a in p[j]&set(group):
            lag[a,j]=max(size(group))
    assert len(chain)+sum(map(len,groups.values()))==len(p)
    return groups,lag,size(chain),{j:size(g) for j,g in groups.items()}

# Independent Bellman-style earliest/latest checks on unlagged technical DAG.
es,ef,ls,lf,end=cpm(P,D)
distance=dict(D)
for _ in P:
    distance={k:max([D[k]]+[distance[a]+D[k] for a in P[k]]) for k in P}
tail=dict(D)
for _ in P:
    tail={k:max([D[k]]+[tail[b]+D[k] for b in P if k in P[b]]) for k in P}
assert all(distance[k]==ef[k] and end-tail[k]==ls[k] for k in P)
assert cpm({"a":set(),"b":set(),"z":{"a","b"}},{"a":2,"b":3,"z":1})==(
    {"a":0,"b":0,"z":3},{"a":2,"b":3,"z":4},{"a":1,"b":0,"z":3},{"a":3,"b":3,"z":4},4)
assert max(v[0] for v in paths(P,D))==end
print("CPM",end,paths(P,D))
for k in P: print(k,es[k],ef[k],ls[k],lf[k],ls[k]-es[k])
priority={k:-v for k,v in tail.items()}
for n in (1,2,3):
    p,use,actual=schedule(n,D,priority)
    before=max(actual[k]+D[k] for k in P)
    assert before==paths(p,D)[0][0]
    chain=paths(p,D)[0][1]
    groups,lag,pb,fb=buffers(p,chain)
    buffered=cpm(p,D,lag)[0]
    stats=validate(p,D,actual,use,n)
    validate(p,D,buffered,use,n,lag)
    b_end=max(buffered[k]+D[k] for k in P)+max(pb)
    assert b_end>=before+max(pb)
    fifo=schedule(n,D,{k:i for i,k in enumerate(P)})[2]
    review={k:D[k]+int("R" in data[k][2] or "A" in data[k][2]) for k in P}
    rs=schedule(n,review,priority)[2]
    print("SCENARIO",n,before,b_end,stats,"alternatives",max(fifo[k]+D[k] for k in P),max(rs[k]+review[k] for k in P))
    print("CHAINS",paths(p,D),"PB",pb,"BUFFERED CHAINS",paths(p,D,lag))
    for j,group in groups.items():
        fp={k:p[k]&set(group) for k in group}
        print("FEED",j,sorted(group),fb[j],paths(fp,D, count=1)[0])
    for k in sorted(P,key=lambda k:(actual[k],k)):
        print(k,actual[k],actual[k]+D[k],buffered[k],buffered[k]+D[k],
              "+".join(f"{r}{i+1}"+(f":{prev}" if prev else "") for r,i,prev in use[k]))
```
