/**
 * Conflict rules: what the pilots and ground crews do by themselves to stay safe, and what
 * the radar notices when you get it wrong. Pure simulation code: no React.
 *
 *   Runway       one aircraft at a time. A pilot on short final goes around if it isn't clear;
 *                two aircraft on it at once is a runway incursion.
 *   Air          flying aircraft must stay airSeparation apart. Holding aircraft are at the
 *                holding level, above the approaches, so they don't count. Losing separation
 *                sets off TCAS, which makes the pilots climb or descend apart: a near-miss,
 *                never a mid-air collision.
 *   Ground       taxiing aircraft stop behind traffic ahead; push-back crews wait for traffic in
 *                the taxilane; arrivals wait before a junction a departure still has to pass;
 *                departures wait before a runway exit a landing aircraft is about to turn off at.
 *   Collision    two aircraft on the ground closer than groundCollision: the shift is over.
 */
import type { Phase } from './aircraft';
import { CONFLICT } from './constants';
import { getNode } from './klia';
import { findRoute } from './routing';
import type { Plane, World } from './world';

// not 'holding': aircraft on their way to a hold or circling it climb to the holding level,
// above the approach traffic, so they never conflict with it (real ATC keeps them apart by height)
const FLYING: Phase[] = ['approaching', 'final', 'goAround', 'climbOut'];
const ON_RUNWAY: Phase[] = ['landing', 'linedUp', 'takeoff'];
const ON_GROUND: Phase[] = [
  'landing',
  'vacated',
  'taxiIn',
  'atGate',
  'pushback',
  'taxiOut',
  'holdingShort',
  'linedUp',
  'takeoff',
];

export type ConflictType = 'separationLost' | 'taxiConflict' | 'runwayIncursion' | 'collision';

export type Collision = { time: number; planeIds: [string, string]; x: number; y: number };

/** Flying and not circling a hold (holding aircraft are stacked above everyone else). */
const isFlying = (p: Plane) => FLYING.includes(p.ac.phase);
const isOnGround = (p: Plane) => ON_GROUND.includes(p.ac.phase);
const runwayOf = (p: Plane) => (p.ac.phase === 'landing' ? p.arrival?.runway : p.departure?.runway);
const isOnRunway = (p: Plane) => ON_RUNWAY.includes(p.ac.phase);

/** The aircraft on `runway` right now, or null. */
export function runwayOccupant(world: World, runway: string): Plane | null {
  for (const p of world.planes.values()) if (isOnRunway(p) && runwayOf(p) === runway) return p;
  return null;
}

/** A plane on final should go around: it's on short final and the runway isn't clear. */
export function mustGoAround(world: World, plane: Plane): boolean {
  if (plane.ac.phase !== 'final') return false;
  const threshold = getNode(plane.arrival!.threshold);
  const distance = Math.hypot(threshold.x - plane.x, threshold.y - plane.y);
  return distance < CONFLICT.shortFinal && runwayOccupant(world, plane.arrival!.runway) !== null;
}

// ---------- ground: who has to wait for whom ----------

/** The aircraft this one is waiting for this tick, or null if it can move. */
export function whoBlocks(world: World, plane: Plane): Plane | null {
  switch (plane.ac.phase) {
    case 'pushback':
      return hasStartedPushback(plane) ? null : pushbackBlocker(world, plane);
    case 'taxiIn':
      return junctionBlocker(world, plane) ?? trafficAhead(world, plane);
    case 'taxiOut':
      return exitBlocker(world, plane) ?? trafficAhead(world, plane);
    case 'landing':
      return trafficAhead(world, plane);
    default:
      return null;
  }
}

/** Traffic close ahead of the nose that isn't coming straight at us: stop behind it. */
function trafficAhead(world: World, plane: Plane): Plane | null {
  for (const other of world.planes.values()) {
    if (other === plane || !isOnGround(other) || other.ac.phase === 'atGate') continue;
    const dx = other.x - plane.x;
    const dy = other.y - plane.y;
    const distance = Math.hypot(dx, dy);
    if (distance === 0 || distance > CONFLICT.followDistance) continue;
    const inFront = angleBetween(plane.heading, Math.atan2(dy, dx)) < CONFLICT.giveWayAngle;
    const headOn = angleBetween(plane.heading, other.heading) > (Math.PI * 2) / 3;
    if (inFront && !headOn) return other;
  }
  return null;
}

/** Push-back crews don't push into the taxilane while traffic still has to come through there. */
function pushbackBlocker(world: World, plane: Plane): Plane | null {
  const myRoute = new Set(nodesAhead(world, plane));
  const pushTo = plane.path[0].node!; // the taxilane spot behind the stand
  for (const other of world.planes.values()) {
    if (other === plane) continue;
    // an arrival already heading into our way out (one further back waits for us instead)
    const next = other.path[other.next]?.node;
    if (other.ac.phase === 'taxiIn' && next && myRoute.has(next)) return other;
    // a departure that will pass right behind us
    if (isMovingOut(other) && nodesAhead(world, other).includes(pushTo)) return other;
  }
  return null;
}

/** An arrival waits before the next junction while a departure still has to pass through it. */
function junctionBlocker(world: World, plane: Plane): Plane | null {
  const target = plane.path[plane.next];
  const next = target?.node;
  if (!next || next.startsWith('STAND_')) return null;
  // already standing on the junction (e.g. it vacated the runway onto taxiway C):
  // waiting there would block the departure, so get off it instead
  if (target.x === plane.x && target.y === plane.y) return null;
  for (const other of world.planes.values())
    if (other !== plane && isMovingOut(other) && nodesAhead(world, other).includes(next))
      return other;
  return null;
}

/**
 * A departure waits before the next junction if a landing aircraft is about to turn off the
 * runway onto it (on 32L, departures taxi past the exits). Close to the junction it keeps going:
 * stopping right in it would be worse, and the landing aircraft stops behind it instead.
 */
function exitBlocker(world: World, plane: Plane): Plane | null {
  const target = plane.path[plane.next];
  if (!target?.node) return null;
  if (Math.hypot(target.x - plane.x, target.y - plane.y) <= CONFLICT.followDistance) return null;
  for (const other of world.planes.values())
    if (other.ac.phase === 'landing' && other.path.at(-1)?.node === target.node) return other;
  return null;
}

/** A push-back has started once the aircraft has moved off its stand (it keeps the gate till done). */
function hasStartedPushback(plane: Plane): boolean {
  const stand = getNode(plane.ac.gate!);
  return plane.x !== stand.x || plane.y !== stand.y;
}

const isMovingOut = (p: Plane) =>
  p.ac.phase === 'taxiOut' || (p.ac.phase === 'pushback' && hasStartedPushback(p));

/** Graph nodes the aircraft still has to pass, including the taxi-out after a push-back. */
function nodesAhead(world: World, plane: Plane): string[] {
  const ahead = plane.path.slice(plane.next).flatMap((w) => (w.node ? [w.node] : []));
  if (plane.ac.phase === 'pushback' && ahead.length > 0) {
    const from = ahead[ahead.length - 1];
    return [...ahead, ...taxiOutRoute(from, plane.departure!.holdingPoint, world.airport.unlocked)];
  }
  return ahead;
}

// taxilane node + holding point + open areas -> the route (the same question comes up every tick)
const taxiOutRoutes = new Map<string, string[]>();
function taxiOutRoute(from: string, to: string, unlocked: ReadonlySet<string>): string[] {
  const key = `${from}|${to}|${[...unlocked].sort().join(',')}`;
  if (!taxiOutRoutes.has(key))
    taxiOutRoutes.set(key, findRoute(from, to, { unlocked })?.nodes ?? []);
  return taxiOutRoutes.get(key)!;
}

/** Smallest angle between two directions, 0..PI. */
function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

// ---------- the radar: spotting conflicts after everyone has moved ----------

export type ConflictFound = { type: ConflictType; a: Plane; b: Plane };

/**
 * Checks every pair of aircraft. Returns the conflicts that STARTED this tick (each is reported
 * once, not every tick) and updates `world.conflicts`, the ones going on right now.
 * A collision sets `world.collision`.
 */
export function checkConflicts(world: World): ConflictFound[] {
  const planes = [...world.planes.values()];
  const before = world.conflicts;
  const now = new Set<string>();
  const started: ConflictFound[] = [];

  const flag = (type: ConflictType, a: Plane, b: Plane, still: boolean, starts: boolean) => {
    const key = conflictKey(type, a, b);
    if (before.has(key) ? still : starts) now.add(key);
    if (now.has(key) && !before.has(key)) started.push({ type, a, b });
  };

  for (let i = 0; i < planes.length; i++)
    for (let j = i + 1; j < planes.length; j++) {
      const a = planes[i];
      const b = planes[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);

      const sameRunway = isOnRunway(a) && isOnRunway(b) && runwayOf(a) === runwayOf(b);
      flag('runwayIncursion', a, b, sameRunway, sameRunway);

      const level =
        isFlying(a) && isFlying(b)
          ? 'air'
          : isOnGround(a) && isOnGround(b) && !(a.ac.phase === 'atGate' && b.ac.phase === 'atGate')
            ? 'ground'
            : null;
      if (!level) continue;
      const limit = level === 'air' ? CONFLICT.airSeparation : CONFLICT.groundSeparation;

      // in the air TCAS steers them apart; on the ground nothing does
      if (level === 'ground' && d < CONFLICT.groundCollision) {
        world.collision = {
          time: world.time,
          planeIds: [a.ac.id, b.ac.id],
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
        };
        started.push({ type: 'collision', a, b });
        world.conflicts = now;
        return started;
      }
      const type = level === 'air' ? 'separationLost' : 'taxiConflict';
      flag(type, a, b, d < limit * CONFLICT.release, d < limit);
    }

  world.conflicts = now;
  return started;
}

/** Ids of aircraft in a conflict right now (drawn with a red marker). */
export function planesInConflict(world: World): Set<string> {
  const ids = new Set<string>();
  for (const key of world.conflicts) {
    const [, a, b] = key.split(':');
    ids.add(a);
    ids.add(b);
  }
  return ids;
}

const conflictKey = (type: ConflictType, a: Plane, b: Plane) =>
  a.ac.id < b.ac.id ? `${type}:${a.ac.id}:${b.ac.id}` : `${type}:${b.ac.id}:${a.ac.id}`;
