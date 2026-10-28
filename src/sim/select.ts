/**
 * "What did the player tap?" Pure functions on the world, no React.
 * Coordinates are map virtual px; `radius` is how close a tap must be.
 */
import { isOpenArea } from './airport';
import type { GraphNode } from './graphTypes';
import { KLIA } from './klia';
import type { Plane, World } from './world';

/** The plane closest to (x, y), if one is within `radius`. */
export function planeAt(world: World, x: number, y: number, radius: number): Plane | null {
  let best: Plane | null = null;
  let bestDistance = radius;
  for (const plane of world.planes.values()) {
    const d = Math.hypot(plane.x - x, plane.y - y);
    if (d <= bestDistance) {
      best = plane;
      bestDistance = d;
    }
  }
  return best;
}

/** Stands an arrival could be sent to right now: in an open area and nobody assigned to them. */
export function freeGates(world: World): GraphNode[] {
  const taken = new Set([...world.planes.values()].map((p) => p.ac.gate));
  return KLIA.nodes.filter(
    (n) =>
      (n.kind === 'stand' || n.kind === 'holding-spot') &&
      isOpenArea(world.airport, n.requires) &&
      !taken.has(n.id),
  );
}

/** The candidate stand closest to (x, y), if one is within `radius`. */
export function standAt(
  candidates: GraphNode[],
  x: number,
  y: number,
  radius: number,
): GraphNode | null {
  let best: GraphNode | null = null;
  let bestDistance = radius;
  for (const stand of candidates) {
    const d = Math.hypot(stand.x - x, stand.y - y);
    if (d <= bestDistance) {
      best = stand;
      bestDistance = d;
    }
  }
  return best;
}
