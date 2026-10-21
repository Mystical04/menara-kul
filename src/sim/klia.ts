import raw from '../../data/klia-graph.json';
import type { Fix, GraphNode, KliaGraph } from './graphTypes';

/** The KLIA taxi graph and airspace, loaded once. Pure data: no React in here. */
export const KLIA = raw as unknown as KliaGraph;

export const nodeById = new Map<string, GraphNode>(KLIA.nodes.map((n) => [n.id, n]));
export const fixById = new Map<string, Fix>(KLIA.airspace.fixes.map((f) => [f.id, f]));

/** Look up a node and fail loudly if the id is wrong (a bug, not a game situation). */
export function getNode(id: string): GraphNode {
  const n = nodeById.get(id);
  if (!n) throw new Error(`Unknown graph node: ${id}`);
  return n;
}

export function getFix(id: string): Fix {
  const f = fixById.get(id);
  if (!f) throw new Error(`Unknown fix: ${id}`);
  return f;
}
