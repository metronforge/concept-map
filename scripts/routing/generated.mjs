const seed = 539556;

function random() {
  let state = seed;
  return (limit) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * limit);
  };
}

function generated(index, choose) {
  const count = 4 + choose(9);
  const ids = Array.from({ length: count }, (_, i) => "n" + i);
  const shaped = index % 3 === 0;
  const pinned = index % 3 === 1;
  const direction = choose(2) ? "down" : "right";
  const nodes = Object.fromEntries(
    ids.map((id, i) => [
      id,
      {
        label: "Node " + i,
        layer: "main",
        ...(shaped && choose(3) !== 0
          ? { kind: choose(2) ? "round" : "choice" }
          : {}),
      },
    ]),
  );
  const edges = {};
  const add = (from, to) => {
    const id = "e" + Object.keys(edges).length;
    edges[id] = {
      from: ids[from],
      to: ids[to],
      ...(choose(4) === 0 ? { label: id } : {}),
    };
  };
  const parents = ids.map((_, i) => choose(i));
  for (let i = 1; i < count; i++) add(parents[i], i);
  const returns = 1 + choose(4);
  for (let i = 0; i < returns; i++) {
    const from = 1 + choose(count - 1);
    add(from, choose(2) ? parents[from] : 0);
  }
  if (choose(4) === 0) {
    const node = choose(count);
    add(node, node);
  }
  const hints = pinned
    ? ids
        .filter((_, i) => i % 3 === 0)
        .map((node, i) => ({
          kind: "pin",
          node,
          strength: "preferred",
          at:
            direction === "down"
              ? [120 + i * 70, 90 + i * 150]
              : [90 + i * 150, 120 + i * 70],
        }))
    : [];
  return {
    format: 3,
    id: "random-" + index,
    title: "Generated map",
    direction,
    layers: { main: { label: "Tree" } },
    nodes,
    edges,
    ...(shaped
      ? {
          kinds: {
            round: { label: "Round", shape: "circle" },
            choice: { label: "Choice", shape: "diamond" },
          },
        }
      : {}),
    ...(pinned ? { layout: { hints } } : {}),
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ids,
            edges: Object.keys(edges),
          },
        ],
      },
    ],
  };
}

export function generatedRoutes() {
  const choose = random();
  return Array.from({ length: 150 }, (_, index) => [
    "generated/" + index,
    generated(index, choose),
  ]);
}
