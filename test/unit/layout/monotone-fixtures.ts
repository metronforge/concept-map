/**
 * Minimised counterexamples to monotonicity of required hints (#275): the map
 * M with the extra required hint C is placed and its drawing satisfies M, yet
 * M alone is not placed. A case with an issue is still open; a case without
 * one was fixed and stays as a regression test.
 */
type Hint = Record<string, unknown>;

export interface MonotoneCase {
  name: string;
  engine: "dagre" | "elk";
  /** Node ids and labels, all in one layer, no edges, direction down. */
  nodes: Record<string, string>;
  base: Hint[];
  extra: Hint;
  /** The open issue; absent once the case is fixed. */
  issue?: number;
}

const four = { a: "Alpha", b: "Beta", c: "Middle node", d: "D" };
const between = (node: string, of: string[], at: number[]): Hint => ({
  kind: "between",
  node,
  of,
  at,
  axes: ["x"],
});
// The maps of #275 whose `between` tick solutions form a sparse lattice.
const lattice = (engine: "dagre" | "elk", k: number, n: number) => ({
  name: `pin b, between m of [a, b] at ${k}/${n}`,
  engine,
  nodes: { a: "Alpha", b: "Beta", m: "Middle node" },
  base: [
    { kind: "pin", node: "b", at: [700, 40] },
    between("m", ["a", "b"], [k, n]),
  ],
  extra: { kind: "pin", node: "a", at: [700 - 10 * n, 40] },
});

export const monotoneCases: MonotoneCase[] = [
  lattice("dagre", 13, 50),
  lattice("dagre", 20, 61),
  lattice("elk", 20, 61),
  ...(["dagre", "elk"] as const).map((engine) => ({
    name: "between d of [a, b] at 1/5 with d above a",
    engine,
    nodes: four,
    base: [
      between("d", ["a", "b"], [1, 5]),
      { kind: "relation", node: "d", side: "above", of: "a" },
    ],
    extra: between("d", ["c", "a"], [1, 2]),
  })),
  ...(["dagre", "elk"] as const).map((engine) => ({
    name: "a pin near the left edge on the second node",
    engine,
    nodes: four,
    base: [{ kind: "pin", node: "d", at: [40, 40] }],
    extra: between("c", ["d", "a"], [1, 2]),
    // Fixed by #298: free boxes move after the pins when needed.
  })),
  {
    name: "a single between hint",
    engine: "elk",
    nodes: four,
    base: [between("c", ["a", "d"], [1, 6])],
    extra: between("b", ["a", "c"], [1, 2]),
    // Fixed when the engine order became a reversible assumption (#299).
  },
  {
    name: "between and align on the same pair",
    engine: "dagre",
    nodes: four,
    base: [
      between("d", ["c", "b"], [2, 3]),
      { kind: "align", nodes: ["d", "b"], same: "y" },
    ],
    extra: { kind: "pin", node: "c", at: [40, 40] },
    // Fixed when the engine order became a reversible assumption (#299).
  },
  // The grid points of these fractions lie further than one lattice step from
  // the rational optimum; fixed by branch and bound over the lattice (#286).
  {
    name: "a single between hint at 5/12",
    engine: "dagre",
    nodes: four,
    base: [between("c", ["a", "d"], [5, 12])],
    extra: between("b", ["a", "c"], [2, 9]),
  },
  {
    name: "between at 3/10 with an alignment of its end",
    engine: "dagre",
    nodes: four,
    base: [
      { kind: "align", nodes: ["a", "c"], same: "y" },
      between("a", ["d", "c"], [3, 10]),
    ],
    extra: { kind: "pin", node: "b", at: [750, 120] },
  },
  {
    name: "a single between hint at 5/11",
    engine: "elk",
    nodes: four,
    base: [between("d", ["a", "b"], [5, 11])],
    extra: { kind: "pin", node: "a", at: [740, 120] },
  },
];
