// Kartu Lentera — the room map: a branching path of nodes from the tower
// foot to the boss. One job: map generation and movement rules.
export const NODE_KIND = {
  BATTLE: 'battle',
  ELITE: 'elite',
  REST: 'rest',
  TREASURE: 'treasure',
  BOSS: 'boss',
};

export const NODE_LABEL = {
  battle: 'Lawan',
  elite: 'Elite',
  rest: 'Api Unggun',
  treasure: 'Harta',
  boss: 'BOS',
};

// Fixed layout: layers of nodes, each with x/y (0..1 of the map panel) and
// links to the next layer. The run always climbs this tower.
function buildLayers() {
  return [
    [{ kind: NODE_KIND.BATTLE, x: 0.5, y: 0.88 }],
    [
      { kind: NODE_KIND.BATTLE, x: 0.22, y: 0.72 },
      { kind: NODE_KIND.BATTLE, x: 0.5, y: 0.70 },
      { kind: NODE_KIND.BATTLE, x: 0.78, y: 0.72 },
    ],
    [
      { kind: NODE_KIND.BATTLE, x: 0.2, y: 0.52 },
      { kind: NODE_KIND.ELITE, x: 0.5, y: 0.50 },
      { kind: NODE_KIND.REST, x: 0.8, y: 0.52 },
    ],
    [
      { kind: NODE_KIND.BATTLE, x: 0.3, y: 0.32 },
      { kind: NODE_KIND.TREASURE, x: 0.7, y: 0.32 },
    ],
    [{ kind: NODE_KIND.BOSS, x: 0.5, y: 0.12 }],
  ];
}

function buildLinks(layers) {
  // links[fromLayer][fromIndex] = [toIndex, ...]
  return [
    [[0, 1, 2]],
    [[0, 1], [0, 1, 2], [1, 2]],
    [[0, 1], [0, 1], [1]],
    [[0], [0]],
    [[]],
  ];
}

/** A fresh map: nodes with ids, layers, links, and the start node current. */
export function newMap() {
  const layers = buildLayers();
  const links = buildLinks(layers);
  const nodes = [];
  layers.forEach((layer, li) => {
    layer.forEach((n, ni) => {
      nodes.push({
        id: `L${li}N${ni}`,
        layer: li, index: ni, kind: n.kind, x: n.x, y: n.y,
        next: (links[li][ni] || []).map((ti) => `L${li + 1}N${ti}`),
        done: false,
      });
    });
  });
  return { nodes, current: nodes[0].id, started: false };
}

export function nodeById(map, id) {
  return map.nodes.find((n) => n.id === id);
}

/** Nodes the player may travel to from the current node. */
export function reachableNodes(map) {
  const cur = nodeById(map, map.current);
  if (!cur) return [];
  if (!map.started) return [cur];
  return cur.next.map((id) => nodeById(map, id));
}

/** Move to a node if it is reachable; returns true when the move happened. */
export function travelTo(map, id) {
  const ok = reachableNodes(map).some((n) => n.id === id);
  if (!ok) return false;
  map.current = id;
  map.started = true;
  return true;
}

export function markDone(map, id) {
  const n = nodeById(map, id);
  if (n) n.done = true;
}
