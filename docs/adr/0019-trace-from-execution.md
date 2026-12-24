# ADR 0019: scenarios traced from a real execution

Status: proposed for 0.9.7 (author's decisions of 24 Dec 2026).

## Context

Writing the flow of `gcd(48, 18)` by hand is tolerable; a binary search over a
thousand elements is not, and a hand-written run can silently disagree with
the algorithm it claims to show.

## Decision

A separate entry `./trace` with no runtime dependency and no DOM. It runs at
build time and in the browser. The map stays hand-written: its structure is
the author's explanation, and only the run comes from the machine.

```js
import { recorder } from "@metronforge/concept-map/trace";

const rec = recorder(map); // reads only map.nodes and map.edges
function gcd(a, b) {
  rec.step("Read the input");
  rec.hop("input", { a, b }, `a = ${a}, b = ${b}`);
  rec.hop("test");
  for (let loop = 1; b !== 0; loop++) {
    rec.step(`Loop ${loop}`);
    const r = a % b;
    rec.hop("remainder", { r }, `${a} mod ${b} = ${r}`);
    [a, b] = [b, r];
    rec.hop("update", { a, b }, `a = ${a}, b = ${b}`);
    rec.hop("test");
  }
  rec.step("Return the result");
  rec.hop("result", {}, `result = ${a}`);
  return a;
}
gcd(48, 18);
const scenario = rec.scenario({ id: "gcd-48-18", label: "gcd(48, 18)" });
```

1. **Hops.** `hop(node, values?, log?, { edge, reverse, fail }?)` records a
   visit. The arrow is the only one from the previous box to this one. When
   there are several, or the hop runs against an arrow or along a self-loop,
   the author names it. Staying in the same box needs no arrow. An unknown box
   or a missing or ambiguous arrow throws at that call and names the hop.
2. **Steps.** `step(title, text?)` starts a step. Without a text the step shows
   its log lines, so its numbers come from the run. Before the first `step()`
   every hop is a step of its own, titled with the label of its box.
3. **Values.** The recorder copies the values it is given and writes only the
   changed ones to `set` ([ADR 0018](0018-state-panel.md)). It collects nothing
   by itself: what the author does not pass is not in the scenario.
4. **Failures.** A failure is a hop with `fail: true` and its message in the
   log. The recorder does not catch exceptions.
5. **Result.** `scenario()` returns an ordinary format-3 scenario; the format
   does not change. `repeat` lists the arrows that get a number on every pass;
   by default an arrow has its first number only. The author's map is then
   validated as usual.

### Long runs

A scenario holds at most 200 hops. A longer one is an error that names the
ways out: a smaller input, or one of these two.

- `skip()` leaves out the current step, when particular passes matter.
- `scenario({ shorten: { first, last } })` shortens a loop. Consecutive steps
  that visit the same boxes along the same arrows are alike; of such a row the
  first and last steps stay.

Every run of left-out steps becomes one step, "Skipped 12 steps", which the
author can reword. Its one hop stays in the box where the token stands and sets
the real values after the gap. Left-out steps must therefore end at the box
where they began; otherwise `scenario()` throws.

## Consequences

- A trace shows one run; it does not prove the algorithm correct.
- A run cannot travel an arrow the map does not have, so a map that disagrees
  with the code fails while recording.
