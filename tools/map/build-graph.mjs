// Menara KUL — taxi graph builder.
// Reads tools/map/klia-layout.json and writes data/klia-graph.json:
//   nodes = points aircraft can be at (junctions, holding points, runway points, stands)
//   edges = the paths between them (taxiway pieces, runway pieces, stand lead-ins)
// Then checks the graph and prints a report. Exits with code 1 if the MVP routes are broken.
// Run from the project root:  node tools/map/build-graph.mjs

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const layout = JSON.parse(readFileSync(join(root, 'tools/map/klia-layout.json'), 'utf8'));
const T = layout.tileSize;
const centre = (tile) => tile * T + T / 2; // tile index -> virtual px (centre of the tile)
const key = (x, y) => `${x},${y}`;

// ---------- 1. every tile of every taxiway, in drawing order ----------
function segmentTiles([x1, y1], [x2, y2]) {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  const out = [];
  for (let k = 0; k <= n; k++)
    out.push([
      x1 + Math.round(((x2 - x1) * k) / (n || 1)),
      y1 + Math.round(((y2 - y1) * k) / (n || 1)),
    ]);
  return out;
}
function taxiTiles(t) {
  const tiles = [];
  t.points.slice(1).forEach((p, i) => {
    const seg = segmentTiles(t.points[i], p);
    tiles.push(...(i === 0 ? seg : seg.slice(1))); // don't repeat the corner tile
  });
  return tiles;
}
const taxiways = layout.taxiways.map((t) => ({ ...t, tiles: taxiTiles(t) }));

// how many taxiways pass through each tile (2+ = a junction)
const tileUse = new Map();
for (const t of taxiways)
  for (const [x, y] of t.tiles) tileUse.set(key(x, y), (tileUse.get(key(x, y)) ?? 0) + 1);

// ---------- 2. which tiles touch a runway ----------
const inRect = (x, y, r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
function runwayAt(x, y) {
  // a taxiway end connects to a runway if it is on the runway or right next to it
  return layout.runways.find((r) => inRect(x, y, r) || inRect(x, y - 1, r) || inRect(x, y + 1, r));
}

// ---------- 3. nodes ----------
const nodes = new Map(); // id -> node
function addNode(id, props) {
  if (!nodes.has(id)) nodes.set(id, { id, ...props });
  return nodes.get(id);
}
const holdingByTile = new Map(layout.holdingPoints.map((h) => [key(h.x, h.y), h]));
const standLaneTile = new Map(); // tile key -> stands that join the lane there

// stands: where is the lane tile behind each stand (the side the aircraft pushes back to)?
for (const s of layout.stands) {
  const midX = s.x + Math.floor(s.w / 2),
    midY = s.y + Math.floor(s.h / 2);
  const lane = {
    right: [s.x - 1, midY],
    left: [s.x + s.w, midY],
    up: [midX, s.y + s.h],
    down: [midX, s.y - 1],
  }[s.nose];
  s.laneTile = lane;
  const k = key(...lane);
  if (!standLaneTile.has(k)) standLaneTile.set(k, []);
  standLaneTile.get(k).push(s);
}

// a taxiway tile becomes a node if it is an end, a corner, a junction, a holding point or a stand entrance
function isNodeTile(t, i) {
  const [x, y] = t.tiles[i];
  const k = key(x, y);
  const corner = t.points.some(([px, py]) => px === x && py === y);
  return (
    i === 0 ||
    i === t.tiles.length - 1 ||
    corner ||
    tileUse.get(k) > 1 ||
    holdingByTile.has(k) ||
    standLaneTile.has(k)
  );
}
function tileNodeId(x, y) {
  const hp = holdingByTile.get(key(x, y));
  return hp ? hp.id : `N_${x}_${y}`;
}

// ---------- 4. edges along taxiways ----------
const edges = [];
const addEdge = (from, to, props) => {
  const a = nodes.get(from),
    b = nodes.get(to);
  edges.push({
    id: `E${edges.length + 1}`,
    from,
    to,
    length: Math.round(Math.hypot(a.x - b.x, a.y - b.y)),
    ...props,
  });
};

for (const t of taxiways) {
  let prev = null;
  t.tiles.forEach(([x, y], i) => {
    if (!isNodeTile(t, i)) return;
    const hp = holdingByTile.get(key(x, y));
    const id = tileNodeId(x, y);
    addNode(id, {
      x: centre(x),
      y: centre(y),
      kind: hp ? 'holding' : 'taxi',
      name: hp ? hp.name : undefined,
      tile: [x, y],
    });
    if (prev)
      addEdge(prev, id, {
        kind: 'taxiway',
        name: t.name,
        oneWay: !!t.oneWay,
        requires: t.requires,
      });
    prev = id;
  });
}

// ---------- 5. runways: a node wherever a taxiway meets it, plus both ends ----------
const runwayMeta = [];
for (const r of layout.runways) {
  const cy = r.y * T + (r.h * T) / 2; // runway centreline (between two tile rows)
  const points = new Map(); // x px -> node id
  const addRunwayPoint = (xPx, kind, name) => {
    const id = `${r.id}@${xPx}`;
    addNode(id, { x: xPx, y: cy, kind, name, runway: r.id });
    points.set(xPx, id);
    return id;
  };
  const leftEnd = addRunwayPoint(r.x * T + T / 2, 'runway-end', r.leftEnd);
  const rightEnd = addRunwayPoint((r.x + r.w) * T - T / 2, 'runway-end', r.rightEnd);

  // connect taxiway ends that touch this runway
  for (const t of taxiways) {
    for (const i of [0, t.tiles.length - 1]) {
      const [x, y] = t.tiles[i];
      if (runwayAt(x, y) !== r) continue;
      const rp = points.get(centre(x)) ?? addRunwayPoint(centre(x), 'runway-point', t.name);
      const tn = tileNodeId(x, y);
      if (tn === rp) continue;
      // a taxiway tile *on* the runway is replaced by the runway point itself
      if (inRect(x, y, r)) {
        for (const e of edges) {
          if (e.from === tn) e.from = rp;
          if (e.to === tn) e.to = rp;
        }
        nodes.delete(tn);
      } else {
        addEdge(tn, rp, { kind: 'taxiway', name: t.name, oneWay: false, requires: t.requires });
      }
    }
  }
  // runway pieces between consecutive points, usable both ways (the active direction is a game rule)
  const xs = [...points.keys()].sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++)
    addEdge(points.get(xs[i - 1]), points.get(xs[i]), {
      kind: 'runway',
      name: r.name,
      oneWay: false,
      requires: r.requires,
    });
  runwayMeta.push({
    id: r.id,
    name: r.name,
    requires: r.requires,
    ends: [
      { name: r.leftEnd, node: leftEnd, heading: 'east' }, // land/depart left-to-right
      { name: r.rightEnd, node: rightEnd, heading: 'west' }, // land/depart right-to-left
    ],
  });
}
// fix edge lengths after runway points replaced tile nodes
for (const e of edges) {
  const a = nodes.get(e.from),
    b = nodes.get(e.to);
  e.length = Math.round(Math.hypot(a.x - b.x, a.y - b.y));
}

// ---------- 6. stands ----------
const problems = [];
for (const s of layout.stands) {
  const sid = `STAND_${s.id}`;
  addNode(sid, {
    x: s.x * T + (s.w * T) / 2,
    y: s.y * T + (s.h * T) / 2,
    kind: s.role === 'holding-spot' ? 'holding-spot' : 'stand',
    name: s.id,
    size: s.size,
    nose: s.nose,
    contact: !!s.contact,
    requires: s.requires,
  });
  const laneId = tileNodeId(...s.laneTile);
  if (!nodes.has(laneId)) {
    problems.push(`Stand ${s.id}: no taxiway at tile ${s.laneTile} behind it`);
    continue;
  }
  addEdge(laneId, sid, { kind: 'stand', name: s.id, oneWay: false, requires: s.requires });
}

// node availability: a node is available if any edge touching it is available
for (const n of nodes.values()) {
  if (n.kind === 'stand' || n.kind === 'holding-spot') continue;
  const touching = edges.filter((e) => e.from === n.id || e.to === n.id);
  n.requires = touching.some((e) => !e.requires) ? null : (touching[0]?.requires ?? null);
}

// ---------- 7. checks ----------
function neighbours(id, { mvpOnly, directed }) {
  const out = [];
  for (const e of edges) {
    if (mvpOnly && e.requires) continue;
    if (e.from === id) out.push(e.to);
    else if (e.to === id && (!directed || !e.oneWay)) out.push(e.from);
  }
  return out;
}
function reachable(start, opts) {
  const seen = new Set([start]),
    queue = [start];
  while (queue.length)
    for (const n of neighbours(queue.shift(), opts))
      if (!seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
  return seen;
}

// (a) pieces of the map that are not joined to the rest at all
const all = new Set(nodes.keys()),
  groups = [];
while (all.size) {
  const g = reachable(all.values().next().value, { mvpOnly: false, directed: false });
  for (const n of g) all.delete(n);
  groups.push(g);
}
groups.sort((a, b) => b.size - a.size);
groups.slice(1).forEach((g) => {
  const names = [...new Set(edges.filter((e) => g.has(e.from)).map((e) => e.name))];
  problems.push(`Not connected to the main network: ${names.join(', ') || [...g].join(', ')}`);
});

// (b) MVP routes: runway exits -> every MVP stand, and every MVP stand -> holding point C1
const mvpStands = layout.stands.filter((s) => !s.requires).map((s) => `STAND_${s.id}`);
const exitNodes = [...nodes.values()]
  .filter(
    (n) => n.kind === 'runway-point' && n.runway === 'RWY_14R_32L' && ['C7', 'C8'].includes(n.name),
  )
  .map((n) => n.id);
const report = [];
for (const ex of exitNodes) {
  const r = reachable(ex, { mvpOnly: true, directed: true });
  for (const s of mvpStands)
    report.push([`${nodes.get(ex).name} exit -> ${s.replace('STAND_', '')}`, r.has(s)]);
}
for (const s of mvpStands)
  report.push([
    `${s.replace('STAND_', '')} -> holding point C1`,
    reachable(s, { mvpOnly: true, directed: true }).has('HP_C1'),
  ]);

// ---------- 8. write ----------
const graph = {
  _about:
    'Generated by tools/map/build-graph.mjs from tools/map/klia-layout.json. Do not edit by hand. Coordinates are map virtual px.',
  nodes: [...nodes.values()].map(({ tile, ...n }) => n),
  edges,
  runways: runwayMeta,
};
mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(join(root, 'data/klia-graph.json'), JSON.stringify(graph, null, 1) + '\n');

const failed = report.filter(([, ok]) => !ok);
console.log(
  `Graph written: ${graph.nodes.length} nodes, ${edges.length} edges -> data/klia-graph.json\n`,
);
console.log(`MVP routes: ${report.length - failed.length}/${report.length} OK`);
for (const [name, ok] of failed) console.log(`  FAIL  ${name}`);
if (problems.length) {
  console.log(`\nWarnings (${problems.length}):`);
  for (const p of problems) console.log(`  - ${p}`);
}
process.exit(failed.length ? 1 : 0);
