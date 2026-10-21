import type { GraphEdge, KliaGraph } from './graphTypes';
import { KLIA } from './klia';

/** A taxi route: the nodes to pass through in order, the edges between them, and the total length. */
export type Route = {
  nodes: string[]; // node ids, starting at `from` and ending at `to`
  edges: GraphEdge[]; // edges[i] joins nodes[i] -> nodes[i + 1]
  length: number; // virtual px
};

export type RouteOptions = {
  /** Unlock ids the player owns. Edges that require anything else are closed. Default: MVP only. */
  unlocked?: ReadonlySet<string>;
  /** Allow driving along runway edges. Off for taxiing; landing and take-off rolls don't use the router. */
  allowRunway?: boolean;
};

type Step = { to: string; edge: GraphEdge };

/**
 * Builds "from this node, where can I go?" lists once.
 * A one-way edge only appears in its `from` node's list; a two-way edge appears in both.
 */
export function buildAdjacency(graph: KliaGraph): Map<string, Step[]> {
  const adj = new Map<string, Step[]>();
  const add = (from: string, step: Step) => {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from)!.push(step);
  };
  for (const edge of graph.edges) {
    add(edge.from, { to: edge.to, edge });
    if (!edge.oneWay) add(edge.to, { to: edge.from, edge });
  }
  return adj;
}

const ADJACENCY = buildAdjacency(KLIA);
const NO_UNLOCKS: ReadonlySet<string> = new Set();

/**
 * Shortest taxi route from one node to another (Dijkstra's algorithm).
 * Returns null when there is no legal route (closed areas, one-way rules).
 */
export function findRoute(from: string, to: string, options: RouteOptions = {}): Route | null {
  const unlocked = options.unlocked ?? NO_UNLOCKS;
  const allowRunway = options.allowRunway ?? false;

  const usable = (edge: GraphEdge, next: string) => {
    if (edge.requires && !unlocked.has(edge.requires)) return false; // locked area
    if (edge.kind === 'runway' && !allowRunway) return false; // don't taxi along a runway
    if (edge.kind === 'stand' && next !== to && edge.from !== from && edge.to !== from)
      return false; // never drive through a stand
    return true;
  };

  // dist = best known distance from `from`; prev = how we got there (for rebuilding the route)
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, Step & { at: string }>();
  const done = new Set<string>();

  while (true) {
    // 1. pick the closest node we haven't finished yet
    let current: string | null = null;
    let best = Infinity;
    for (const [node, d] of dist) {
      if (!done.has(node) && d < best) {
        best = d;
        current = node;
      }
    }
    if (current === null) return null; // nothing left to explore: no route
    if (current === to) break; // reached the target by the shortest way
    done.add(current);

    // 2. try every step out of it; keep any that is shorter than what we knew
    for (const step of ADJACENCY.get(current) ?? []) {
      if (done.has(step.to) || !usable(step.edge, step.to)) continue;
      const d = best + step.edge.length;
      if (d < (dist.get(step.to) ?? Infinity)) {
        dist.set(step.to, d);
        prev.set(step.to, { ...step, at: current });
      }
    }
  }

  // 3. walk back from the target to the start to get the route in order
  const nodes = [to];
  const edges: GraphEdge[] = [];
  let cursor = to;
  while (cursor !== from) {
    const p = prev.get(cursor)!;
    edges.unshift(p.edge);
    nodes.unshift(p.at);
    cursor = p.at;
  }
  return { nodes, edges, length: dist.get(to)! };
}
