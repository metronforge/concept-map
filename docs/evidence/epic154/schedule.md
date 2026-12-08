# Calculated schedule

Historical calculation at `a04d737`. Use the [corrected execution model](corrected.md)
for current work release and scheduling. The previous results apply only to
its original activity and barrier assumptions.

## Method and decision

The forward/backward CPM pass and the resource list schedule are separate.
The scheduler inserts the ready activity with earliest feasible start,
ties by longest remaining technical path and then ID. It chooses the
earliest-free indexed lane of each required role, never preempts, and
records the prior activity in each lane as a resource edge. Independent
per-tick occupancy validation confirms the same starts are feasible.
Compare input-order priority and the same policy with one additional WU
per review and author activity. This is a reproducible heuristic; S1 and
S2 optimality has not been established. S3 attains the 50 WU technical
lower bound in the unbuffered model.

| Scenario | Modeled I capacity | Unbuffered | With feeding lags | Project buffer | Planned protected finish | Alternate priority | Review sensitivity unbuffered |
| -------- | ------------------ | ---------- | ----------------- | -------------- | ------------------------ | ------------------ | ----------------------------- |
| S1       | 1                  | 70         | 70                | 35             | 105                      | 70                 | 80                            |
| S2       | 2                  | 54         | 66                | 28             | 94                       | 56                 | 64                            |
| S3       | 3                  | 50         | 63                | 26             | 89                       | 53                 | 60                            |

Recommend S2 if two disjoint implementation streams and the stated review
and CI slots can be secured; S1 is the feasible lower-capacity plan. S3
saves only four unbuffered WU over S2 and five protected WU while adding
coordination. All scenarios use I/F/Q/R/A/C totals of 45/23/10/10/5/10
role-WU. Divide by unbuffered makespan times lane count for utilization.
Implementation utilization is 64.3%, 41.7% and 30.0% respectively.
In S1 implementation order dominates. In S2 the disjoint implementation
constraint still adds four WU, and the serial join/approval chain limits
further gains. In S3 the technical joins and single review/integration
gates dominate; utilization alone misses that constraint. An additional WU
at every R/A check adds ten WU in all three scenarios.

## Uncertainty and buffers

For each critical path/chain use one stable representative in ties, while
reporting tied and near chains. The half-sum estimate is the rounded-up
half of the removed safety allowances; the RSS estimate is the rounded-up
root sum square of those same extra allowances. RSS gives a comparison,
not a confidence level. Choose the larger sizing at each join and finish:
shared contract defects, compiler errors, provider versions and author/CI
queues can correlate durations. This hybrid is an initial control
heuristic, not a worst-case guarantee. All-off-chain activities are assigned
once to their earliest reachable selected-chain join in the resource DAG.
This avoids assigning shared activity uncertainty twice. A feeding group
can contain several routes; its longest internal route is shown and its
buffer uses the group allowances. Insert the chosen lag at direct group
edges to the join and recompute starts on the original resource order.
The reported buffered paths may shift to a newly protected feeder. The
project buffer starts after buffered A4, with no work or resource activity
in that reserve. Resource buffers are readiness alerts: confirm reviewer,
author and runner at the predecessor review handoff and again before
release. They are not WU added to durations.

## Calculation output key

CPM rows are ID, ES, EF, LS, LF, total float (zero indicates critical
membership). Scenario rows are ID, unbuffered start/finish, buffered
start/finish, and per-role lane with previous lane occupant after the
colon. CHAIN entries give the chosen chain first, followed by ties or
near-critical alternatives. FEED rows give join, disjoint contributors,
half-sum/RSS, and longest internal route. The output is generated, not raw
solver or browser data.

```text
CPM 50 [(50, ('F', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (50, ('F', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (50, ('O', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (50, ('O', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))]
F 0 4 0 4 0
B 0 3 1 4 1
O 0 4 0 4 0
R0 4 6 4 6 0
A0 6 7 6 7 0
P 7 10 7 10 0
T 7 11 9 13 2
M 7 12 8 13 1
V 10 13 10 13 0
R1 13 15 13 15 0
A1 15 16 15 16 0
L 16 20 16 20 0
G 16 20 20 24 4
D 16 19 21 24 5
N 16 19 21 24 5
K 16 20 16 20 0
I0 20 24 20 24 0
C1 24 27 24 27 0
R2 27 29 27 29 0
A2 29 30 29 30 0
E 30 34 30 34 0
C2 34 38 34 38 0
R3 38 40 38 40 0
A3 40 41 40 41 0
X 41 44 41 44 0
C3 44 47 44 47 0
R4 47 49 47 49 0
A4 49 50 49 50 0
SCENARIO 1 70 105 {'I': 45, 'F': 23, 'Q': 10, 'R': 10, 'A': 5, 'C': 10} alternatives 70 80
CHAINS [(70, ('F', 'B', 'R0', 'A0', 'P', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (67, ('F', 'B', 'P', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (67, ('F', 'B', 'R0', 'A0', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (67, ('F', 'B', 'R0', 'A0', 'P', 'M', 'T', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))] PB (35, 15) BUFFERED CHAINS [(70, ('F', 'B', 'R0', 'A0', 'P', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (70, ('O', 'R0', 'A0', 'P', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (67, ('F', 'B', 'P', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (67, ('F', 'B', 'R0', 'A0', 'M', 'T', 'R1', 'A1', 'K', 'L', 'G', 'I0', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))]
FEED C1 ['N'] (1, 2) (3, ('N',))
FEED R1 ['V'] (1, 2) (3, ('V',))
FEED R0 ['O'] (2, 3) (4, ('O',))
F 0 4 0 4 I1+F1
O 0 4 0 4 Q1
B 4 7 4 7 I1:F
R0 7 9 7 9 R1
A0 9 10 9 10 A1
P 10 13 10 13 I1:B
M 13 18 13 18 I1:P
V 13 16 13 16 Q1:O
T 18 22 18 22 I1:M+F1:F
R1 22 24 22 24 R1:R0
A1 24 25 24 25 A1:A0
K 25 29 25 29 I1:T
N 25 28 25 28 Q1:V
L 29 33 29 33 I1:K+F1:T
G 33 37 33 37 I1:L
I0 37 41 37 41 I1:G+F1:L
D 41 44 41 44 I1:I0
C1 44 47 44 47 C1
R2 47 49 47 49 R1:R1
A2 49 50 49 50 A1:A1
E 50 54 50 54 I1:D+F1:I0
C2 54 58 54 58 C1:C1
R3 58 60 58 60 R1:R2
A3 60 61 60 61 A1:A2
X 61 64 61 64 I1:E+F1:E
C3 64 67 64 67 C1:C2
R4 67 69 67 69 R1:R3
A4 69 70 69 70 A1:A3
SCENARIO 2 54 94 {'I': 45, 'F': 23, 'Q': 10, 'R': 10, 'A': 5, 'C': 10} alternatives 56 64
CHAINS [(54, ('F', 'R0', 'A0', 'P', 'T', 'R1', 'A1', 'K', 'G', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (54, ('O', 'R0', 'A0', 'P', 'T', 'R1', 'A1', 'K', 'G', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (53, ('B', 'R0', 'A0', 'P', 'T', 'R1', 'A1', 'K', 'G', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (53, ('F', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'G', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))] PB (28, 13) BUFFERED CHAINS [(66, ('O', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (66, ('O', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (65, ('B', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (65, ('B', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))]
FEED C1 ['I0', 'L', 'N'] (5, 6) (8, ('L', 'I0'))
FEED R1 ['M', 'V'] (3, 5) (5, ('M',))
FEED R0 ['B', 'O'] (3, 5) (4, ('O',))
B 0 3 0 3 I2
F 0 4 0 4 I1+F1
O 0 4 0 4 Q1
R0 4 6 9 11 R1
A0 6 7 11 12 A1
M 7 12 12 17 I1:F
P 7 10 12 15 I2:B
T 10 14 15 19 I2:P+F1:F
V 10 13 15 18 Q1:O
R1 14 16 23 25 R1:R0
A1 16 17 25 26 A1:A0
K 17 21 26 30 I1:M
L 17 21 26 30 I2:T+F1:T
N 17 20 26 29 Q1:V
G 21 25 30 34 I1:K
I0 21 25 30 34 I2:L+F1:L
D 25 28 34 37 I1:G
C1 28 31 40 43 C1
R2 31 33 43 45 R1:R1
A2 33 34 45 46 A1:A1
E 34 38 46 50 I2:I0+F1:I0
C2 38 42 50 54 C1:C1
R3 42 44 54 56 R1:R2
A3 44 45 56 57 A1:A2
X 45 48 57 60 I1:D+F1:E
C3 48 51 60 63 C1:C2
R4 51 53 63 65 R1:R3
A4 53 54 65 66 A1:A3
SCENARIO 3 50 89 {'I': 45, 'F': 23, 'Q': 10, 'R': 10, 'A': 5, 'C': 10} alternatives 53 60
CHAINS [(50, ('F', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (50, ('F', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (50, ('O', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'K', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (50, ('O', 'R0', 'A0', 'P', 'V', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))] PB (26, 12) BUFFERED CHAINS [(63, ('O', 'R0', 'A0', 'M', 'R1', 'A1', 'G', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (63, ('O', 'R0', 'A0', 'M', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (62, ('B', 'R0', 'A0', 'M', 'R1', 'A1', 'G', 'D', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4')), (62, ('B', 'R0', 'A0', 'M', 'R1', 'A1', 'L', 'I0', 'C1', 'R2', 'A2', 'E', 'C2', 'R3', 'A3', 'X', 'C3', 'R4', 'A4'))]
FEED C1 ['D', 'G', 'N'] (4, 5) (7, ('G', 'D'))
FEED I0 ['L'] (2, 4) (4, ('L',))
FEED R1 ['M', 'T'] (4, 5) (5, ('M',))
FEED R0 ['B', 'O'] (3, 5) (4, ('O',))
B 0 3 0 3 I2
F 0 4 0 4 I1+F1
O 0 4 0 4 Q1
R0 4 6 9 11 R1
A0 6 7 11 12 A1
M 7 12 12 17 I2:B
P 7 10 12 15 I3
T 7 11 12 16 I1:F+F1:F
V 10 13 15 18 Q1:O
R1 13 15 22 24 R1:R0
A1 15 16 24 25 A1:A0
G 16 20 25 29 I2:M
K 16 20 25 29 I3:P
L 16 20 25 29 I1:T+F1:T
N 16 19 25 28 Q1:V
D 20 23 29 32 I2:G
I0 20 24 33 37 I1:L+F1:L
C1 24 27 37 40 C1
R2 27 29 40 42 R1:R1
A2 29 30 42 43 A1:A1
E 30 34 43 47 I3:K+F1:I0
C2 34 38 47 51 C1:C1
R3 38 40 51 53 R1:R2
A3 40 41 53 54 A1:A2
X 41 44 54 57 I2:D+F1:E
C3 44 47 57 60 C1:C2
R4 47 49 60 62 R1:R3
A4 49 50 62 63 A1:A3
```

## Chain comparison

The complete sequences are printed above. This compressed view shows
the selected S2 chain and the feeding joins. O also gives an equal-length
start into R0. The buffered chain shifts toward O/V and K or L through I0.
The final planned project buffer begins at WU 66.

```mermaid
flowchart LR
  F["F"] --> R0["R0 → A0"]
  R0 --> P["P → T"]
  P --> R1["R1 → A1"]
  R1 --> K["K → G → D"]
  K --> C1["C1 → R2 → A2"]
  C1 --> E["E → C2 → R3 → A3"]
  E --> X["X → C3 → R4 → A4"]
  X --> PB["Project buffer 28 WU"]
  O["B and O"] -.->|feed 5| R0
  V["M and V"] -.->|feed 5| R1
  I0["L, I0 and N"] -.->|feed 6| C1
```

S1 adds consecutive I work before the early foundation checks and again
before shared shadow qualification. S3 removes those technical delays
but has four matching unbuffered longest paths. S2 has two tied chains
and paths within one WU; early oracle delay or review delay matters as
much as direct implementation speed.

## Control and readiness

Use the current constraint's calendar to release work. In S1 keep the
implementer on one ready package until a clean handoff. In S2 reserve
exclusive foundation ownership for F, T, L, I0, E and X. Use the other
stream only for disjoint providers or policy work with accepted interfaces.
In S3 exploit parallel provider preparation only while Q/R/A and C are
ready to consume it. Limit unreviewed batches to one per upcoming review
gate. Prepare independent fixtures early, subordinate output and release
to the availability of verification and review, and elevate those slots
before adding a fourth implementation stream. Reassess once the queue or
critical chain shifts, particularly after A1 and A3.

Monitor remaining WU, active owner, blocked cause, review/CI queue, and
forecast completion/arrival at protected joins. Freeze each buffer's
planned window at release. Consumption is the forecast lateness against
its feeding arrival or unbuffered-with-feeding finish, divided by its
allocated buffer. For a zero forecast penetration use zero. Normalize
project completion against the protected schedule's pre-project-buffer
finish. A resource readiness miss is a signal to update availability,
not a second charge. Green under one-third, yellow from one-third to
under two-thirds, red at two-thirds or more. These are initial triggers:
continue green, investigate cause and reserve/resequence disjoint work
in yellow, and re-estimate, coordinate capacity and replan the remaining
resource DAG at red or when a checked gate becomes unavailable. Track
the forecast and actual variance separately. Preserve correctness and
independent gates even when forecasts slip. Do not use reserves for scope
expansion.
