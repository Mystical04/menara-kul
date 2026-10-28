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
    // each end that can be used also says where departures wait and where landings leave the runway
    ends: [
      { name: r.leftEnd, node: leftEnd, heading: 'east', ...r.ends?.[r.leftEnd] }, // land/depart left-to-right
      { name: r.rightEnd, node: rightEnd, heading: 'west', ...r.ends?.[r.rightEnd] }, // land/depart right-to-left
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

// (b) MVP routes, for every runway end in use: its landing exit -> every MVP stand,
//     and every MVP stand -> the holding point its departures wait at
const mvpStands = layout.stands.filter((s) => !s.requires).map((s) => `STAND_${s.id}`);
const report = [];
for (const rw of runwayMeta.filter((r) => !r.requires))
  for (const end of rw.ends.filter((e) => e.holdingPoint)) {
    const exit = [...nodes.values()].find(
      (n) => n.runway === rw.id && n.kind === 'runway-point' && n.name === end.exit,
    );
    if (!exit) {
      report.push([`${end.name}: exit ${end.exit} is not on runway ${rw.name}`, false]);
      continue;
    }
    const fromExit = reachable(exit.id, { mvpOnly: true, directed: true });
    const hpName = nodes.get(end.holdingPoint)?.name ?? end.holdingPoint;
    for (const s of mvpStands) {
      const stand = s.replace('STAND_', '');
      report.push([`${end.name}: ${end.exit} exit -> ${stand}`, fromExit.has(s)]);
      report.push([
        `${end.name}: ${stand} -> holding point ${hpName}`,
        reachable(s, { mvpOnly: true, directed: true }).has(end.holdingPoint),
      ]);
    }
  }

// ---------- 7c. airspace: arrivals, holds, missed approaches, departures ----------
const air = layout.airspace;
const mapW = layout.widthTiles * T;
const mapH = layout.heightTiles * T;
const fixes = new Map(air.fixes.map((f) => [f.id, f]));
const airProblems = [];

for (const f of air.fixes) {
  if (f.x < 0 || f.x > mapW || f.y < 0 || f.y > mapH)
    airProblems.push(`Fix ${f.id} is outside the map`);
  const onEdge = f.x === 0 || f.x === mapW || f.y === 0 || f.y === mapH;
  if ((f.kind === 'entry' || f.kind === 'exit') && !onEdge) {
    airProblems.push(`Fix ${f.id} is an ${f.kind} but is not on the map edge`);
  }
}

function checkFixes(owner, ids) {
  for (const id of ids) if (!fixes.has(id)) airProblems.push(`${owner}: unknown fix ${id}`);
}

// finds a runway end by name, e.g. ('RWY_14R_32L', '14R')
function findRunwayEnd(runwayId, endName) {
  const rw = runwayMeta.find((r) => r.id === runwayId);
  const end = rw?.ends.find((e) => e.name === endName);
  if (!end) return null;
  const other = rw.ends.find((e) => e !== end);
  return {
    end,
    node: nodes.get(end.node),
    otherNode: nodes.get(other.node),
    dir: end.heading === 'east' ? 1 : -1,
  };
}

for (const a of air.arrivals) {
  checkFixes(a.id, [...a.route, a.hold, ...a.missedApproach]);
  const re = findRunwayEnd(a.runway, a.end);
  if (!re) {
    airProblems.push(`${a.id}: runway end ${a.end} not found`);
    continue;
  }
  a.threshold = re.end.node; // where the aircraft touches down
  a.exit = re.end.exit; // the taxiway it leaves the runway by
  if (!a.exit)
    airProblems.push(`${a.id}: runway end ${a.end} has no "exit" in its runway's "ends"`);
  const faf = fixes.get(a.route.at(-1));
  if (faf?.kind !== 'final-fix') {
    airProblems.push(`${a.id}: route must end at a final-fix`);
    continue;
  }
  if (faf.y !== re.node.y)
    airProblems.push(
      `${a.id}: ${faf.id} is not on the runway centreline (y ${faf.y}, runway y ${re.node.y})`,
    );
  if ((re.node.x - faf.x) * re.dir <= 0)
    airProblems.push(`${a.id}: ${faf.id} is not in front of runway ${a.end}`);
  if (fixes.get(a.hold)?.kind !== 'holding')
    airProblems.push(`${a.id}: ${a.hold} is not a holding fix`);
}

for (const d of air.departures) {
  checkFixes(d.id, d.route);
  const re = findRunwayEnd(d.runway, d.end);
  if (!re) {
    airProblems.push(`${d.id}: runway end ${d.end} not found`);
    continue;
  }
  d.lineUp = re.end.node; // take-off starts here...
  d.rollTowards = re.otherNode.id; // ...and the roll heads towards the other end
  d.holdingPoint = re.end.holdingPoint; // where it waits before lining up
  if (nodes.get(d.holdingPoint)?.kind !== 'holding')
    airProblems.push(`${d.id}: runway end ${d.end} needs a "holdingPoint" in its runway's "ends"`);
  const first = fixes.get(d.route[0]);
  if (first && (first.x - re.otherNode.x) * re.dir <= 0)
    airProblems.push(`${d.id}: first fix ${first.id} must be past the end of the runway`);
  if (fixes.get(d.route.at(-1))?.kind !== 'exit')
    airProblems.push(`${d.id}: route must end at an exit fix`);
}

if (!air.arrivals.some((a) => !a.requires)) airProblems.push('No MVP arrival route');
if (!air.departures.some((d) => !d.requires)) airProblems.push('No MVP departure route');
problems.push(...airProblems);

// ---------- 8. write ----------
const graph = {
  _about:
    'Generated by tools/map/build-graph.mjs from tools/map/klia-layout.json. Do not edit by hand. Coordinates are map virtual px.',
  nodes: [...nodes.values()].map(({ tile, ...n }) => n),
  edges,
  runways: runwayMeta,
  airspace: { fixes: air.fixes, arrivals: air.arrivals, departures: air.departures },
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
process.exit(failed.length || airProblems.length ? 1 : 0);
