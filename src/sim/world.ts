/**
 * The world: every aircraft, where it is, and where it's going.
 * `tick()` moves everything forward by one fixed time step. No React, no drawing.
 */
import {
  type Aircraft,
  type Command,
  type SimEvent,
  applyCommand,
  applyEvent,
  isFinished,
  newArrival,
  newParked,
} from './aircraft';
import {
  DEPARTURE_HOLDING_POINT,
  HOLDING_FUEL_SECONDS,
  LANDING_EXIT,
  LIFTOFF_DISTANCE,
  SPEED,
  TAKEOFF_ACCELERATION,
  TICK_SECONDS,
  TURNAROUND_SECONDS,
} from './constants';
import type { ArrivalRoute, DepartureRoute, GraphNode } from './graphTypes';
import { KLIA, getFix, getNode } from './klia';
import { findRoute } from './routing';

/** A point to fly or taxi to. `node` is set when the point is a graph node (ground). */
export type Waypoint = { x: number; y: number; node?: string };

export type Plane = {
  ac: Aircraft; // state machine part: phase, gate, timers
  x: number; // position, map virtual px
  y: number;
  prevX: number; // position at the previous tick (for smooth drawing between ticks)
  prevY: number;
  heading: number; // radians, 0 = facing right (east), PI/2 = facing down
  speed: number; // px per second right now
  path: Waypoint[]; // where it's going
  next: number; // index in `path` of the waypoint it's heading to
  reverse: boolean; // true while being pushed back (moves backwards)
  node: string | null; // last graph node it passed (for working out taxi routes)
  orbit: { cx: number; cy: number; r: number; angle: number } | null; // set while circling a hold
  holdAt: string | null; // which holding fix it uses (changes after a go-around)
  rolled: number; // px travelled on the take-off roll
  arrival: ArrivalRoute | null;
  departure: DepartureRoute | null;
};

export type WorldEvent = {
  time: number;
  planeId: string;
  callsign: string;
  type: SimEvent['type'] | 'autoHold';
};

export type World = {
  time: number; // real seconds since the shift started
  planes: Map<string, Plane>;
  log: WorldEvent[]; // everything that happened, for the UI and for tests
  nextId: number;
};

export function createWorld(): World {
  return { time: 0, planes: new Map(), log: [], nextId: 1 };
}

// ---------- spawning ----------

export function spawnArrival(
  world: World,
  callsign: string,
  arrivalId: string,
  fuel = HOLDING_FUEL_SECONDS,
): Plane {
  const arrival = KLIA.airspace.arrivals.find((a) => a.id === arrivalId);
  if (!arrival) throw new Error(`Unknown arrival route ${arrivalId}`);
  const route = arrival.route.map(fixPoint);
  const plane = basePlane(newArrival(`P${world.nextId++}`, callsign, fuel), route[0].x, route[0].y);
  plane.arrival = arrival;
  plane.holdAt = arrival.hold;
  plane.departure = KLIA.airspace.departures[0]; // which way it leaves after its turnaround
  plane.speed = SPEED.air;
  plane.path = route.slice(1);
  world.planes.set(plane.ac.id, plane);
  return plane;
}

export function spawnParked(
  world: World,
  callsign: string,
  gate: string,
  departureId: string,
  turnaround = TURNAROUND_SECONDS,
): Plane {
  const departure = KLIA.airspace.departures.find((d) => d.id === departureId);
  if (!departure) throw new Error(`Unknown departure route ${departureId}`);
  const stand = getNode(gate);
  const plane = basePlane(
    newParked(`P${world.nextId++}`, callsign, gate, turnaround),
    stand.x,
    stand.y,
  );
  plane.departure = departure;
  plane.node = gate;
  plane.heading = noseHeading(stand);
  world.planes.set(plane.ac.id, plane);
  return plane;
}

function basePlane(ac: Aircraft, x: number, y: number): Plane {
  return {
    ac,
    x,
    y,
    prevX: x,
    prevY: y,
    heading: 0,
    speed: 0,
    path: [],
    next: 0,
    reverse: false,
    node: null,
    orbit: null,
    holdAt: null,
    rolled: 0,
    arrival: null,
    departure: null,
  };
}

// ---------- player commands ----------

export type WorldCommandResult = { ok: true } | { ok: false; reason: string };

/** Gives a command to one aircraft. Checks the world rules (free gate, route exists) on top of the state machine. */
export function giveCommand(world: World, planeId: string, command: Command): WorldCommandResult {
  const plane = world.planes.get(planeId);
  if (!plane) return { ok: false, reason: 'No such aircraft' };

  if (command.type === 'taxiToGate') {
    const occupiedBy = [...world.planes.values()].find(
      (p) => p !== plane && p.ac.gate === command.gate,
    );
    if (occupiedBy)
      return {
        ok: false,
        reason: `${getNode(command.gate).name} is occupied by ${occupiedBy.ac.callsign}`,
      };
    const from = taxiStartNode(plane);
    if (!from || !findRoute(from, command.gate))
      return { ok: false, reason: 'No taxi route to that gate' };
  }

  const result = applyCommand(plane.ac, command);
  if (!result.ok) return result;
  const before = plane.ac.phase;
  plane.ac = result.aircraft;
  if (plane.ac.phase !== before || command.type === 'taxiToGate') enterPhase(plane, before);
  return { ok: true };
}

// ---------- the tick ----------

/** Moves the world forward by one fixed step. Call it 10 times per second. */
export function tick(world: World, dt = TICK_SECONDS): void {
  world.time += dt;
  for (const plane of world.planes.values()) {
    plane.prevX = plane.x;
    plane.prevY = plane.y;
    updatePlane(world, plane, dt);
  }
  for (const [id, plane] of world.planes) if (isFinished(plane.ac)) world.planes.delete(id);
}

function updatePlane(world: World, plane: Plane, dt: number) {
  const { ac } = plane;
  const raise = (event: SimEvent) => {
    const before = plane.ac.phase;
    plane.ac = applyEvent(plane.ac, event);
    world.log.push({ time: world.time, planeId: ac.id, callsign: ac.callsign, type: event.type });
    enterPhase(plane, before);
  };

  // timers
  if (ac.phase === 'approaching' || ac.phase === 'holding' || ac.phase === 'goAround') {
    plane.ac = { ...plane.ac, fuelLeft: plane.ac.fuelLeft - dt };
    if (plane.ac.fuelLeft <= 0) return raise({ type: 'fuelOut' });
  }
  if (ac.phase === 'atGate' && ac.turnaroundLeft > 0) {
    plane.ac = { ...plane.ac, turnaroundLeft: Math.max(0, ac.turnaroundLeft - dt) };
  }

  // movement
  if (plane.orbit) return circle(plane, dt);
  if (ac.stopped) return;
  if (ac.phase === 'landing') plane.speed = landingSpeed(plane);
  if (ac.phase === 'takeoff') plane.speed += TAKEOFF_ACCELERATION * dt;

  const distance = plane.speed * dt;
  const arrived = advance(plane, distance);
  if (ac.phase === 'takeoff') {
    plane.rolled += distance;
    if (plane.rolled >= LIFTOFF_DISTANCE) return raise({ type: 'airborne' });
  }
  if (!arrived) return;

  // reached the end of the current path: what happens next depends on the phase
  switch (plane.ac.phase) {
    case 'approaching': {
      // reached the final fix without a landing clearance: hold
      const held = applyCommand(plane.ac, { type: 'hold' });
      if (held.ok) plane.ac = held.aircraft;
      world.log.push({ time: world.time, planeId: ac.id, callsign: ac.callsign, type: 'autoHold' });
      return enterPhase(plane, 'approaching');
    }
    case 'final':
      return raise({ type: 'touchdown' });
    case 'landing':
      return raise({ type: 'vacatedRunway' });
    case 'taxiIn':
      return raise({ type: 'arrivedAtGate', turnaround: TURNAROUND_SECONDS });
    case 'pushback':
      return raise({ type: 'pushbackDone' });
    case 'taxiOut':
      return raise({ type: 'reachedHoldingPoint' });
    case 'climbOut':
      return raise({ type: 'leftMap' });
    case 'goAround':
      return raise({ type: 'missedApproachDone' });
    case 'holding': // reached the holding fix: start circling
      startOrbit(plane);
      return;
    case 'linedUp': // on the runway: face down it, ready to go
      plane.heading = runwayHeading(plane);
      return;
  }
}

// ---------- what each phase does when it starts ----------

function enterPhase(plane: Plane, from: Aircraft['phase']) {
  const { ac } = plane;
  plane.orbit = null;
  plane.reverse = false;
  switch (ac.phase) {
    case 'holding': {
      const fix = getFix(plane.holdAt!);
      setPath(plane, [{ x: fix.x + (fix.radius ?? 24), y: fix.y }], SPEED.air);
      break;
    }
    case 'final': {
      const threshold = nodePoint(getNode(plane.arrival!.threshold));
      // from the approach: keep flying the rest of the route (it ends at the final fix).
      // from a hold: fly to the final fix first, so the plane always lines up with the runway.
      const faf = fixPoint(plane.arrival!.route.at(-1)!);
      const rest = from === 'approaching' ? plane.path.slice(plane.next) : [faf];
      setPath(plane, [...rest, threshold], SPEED.final);
      break;
    }
    case 'goAround': {
      // keep flying straight along the approach line over the runway, then fly the missed approach
      const straightAhead = plane.path.slice(plane.next).map(({ x, y }) => ({ x, y })); // in the air: no nodes
      const fixes = plane.arrival!.missedApproach;
      plane.holdAt = fixes.at(-1)!; // after a go-around it holds at the end of the missed approach
      const hold = getFix(plane.holdAt);
      setPath(
        plane,
        [
          ...straightAhead,
          ...fixes.slice(0, -1).map(fixPoint),
          { x: hold.x + (hold.radius ?? 24), y: hold.y },
        ],
        SPEED.air,
      );
      break;
    }
    case 'landing':
      setPath(plane, landingRoll(plane), SPEED.landingTouchdown);
      break;
    case 'vacated':
      setPath(plane, [], 0);
      break;
    case 'taxiIn': {
      const route = findRoute(taxiStartNode(plane)!, ac.gate!);
      setPath(
        plane,
        route!.nodes.map((id) => nodePoint(getNode(id))),
        SPEED.taxi,
      );
      break;
    }
    case 'atGate': {
      const stand = getNode(plane.node!);
      plane.x = stand.x;
      plane.y = stand.y;
      plane.heading = noseHeading(stand);
      setPath(plane, [], 0);
      break;
    }
    case 'pushback': {
      const lane = KLIA.edges.find(
        (e) => e.kind === 'stand' && (e.to === plane.node || e.from === plane.node),
      )!;
      const laneNode = lane.to === plane.node ? lane.from : lane.to;
      setPath(plane, [nodePoint(getNode(laneNode))], SPEED.pushback);
      plane.reverse = true;
      break;
    }
    case 'taxiOut': {
      const route = findRoute(plane.node!, DEPARTURE_HOLDING_POINT);
      setPath(
        plane,
        route!.nodes.map((id) => nodePoint(getNode(id))),
        SPEED.taxi,
      );
      break;
    }
    case 'holdingShort':
      setPath(plane, [], 0);
      break;
    case 'linedUp': {
      // roll onto the runway point next to the holding point, then turn to face down the runway
      const hp = DEPARTURE_HOLDING_POINT;
      const runwayPoint = KLIA.edges
        .filter((e) => e.from === hp || e.to === hp)
        .map((e) => getNode(e.from === hp ? e.to : e.from))
        .find((n) => n.runway)!;
      setPath(plane, [nodePoint(runwayPoint)], SPEED.taxi);
      break;
    }
    case 'takeoff': {
      const far = getNode(plane.departure!.rollTowards);
      setPath(plane, [nodePoint(far)], 0);
      plane.rolled = 0;
      break;
    }
    case 'climbOut':
      setPath(plane, plane.departure!.route.map(fixPoint), SPEED.air);
      break;
  }
}

/** Runway nodes from the threshold to the exit, then the first taxiway node off the runway. */
function landingRoll(plane: Plane): Waypoint[] {
  const threshold = getNode(plane.arrival!.threshold);
  const exit = KLIA.nodes.find(
    (n) => n.runway === threshold.runway && n.kind === 'runway-point' && n.name === LANDING_EXIT,
  )!;
  const dir = Math.sign(exit.x - threshold.x);
  const onTheWay = KLIA.nodes
    .filter(
      (n) =>
        n.runway === threshold.runway && (n.x - threshold.x) * dir > 0 && (exit.x - n.x) * dir >= 0,
    )
    .sort((a, b) => (a.x - b.x) * dir);
  const exitEdge = KLIA.edges.find(
    (e) =>
      e.kind === 'taxiway' && e.name === LANDING_EXIT && (e.from === exit.id || e.to === exit.id),
  )!;
  const offRunway = getNode(exitEdge.from === exit.id ? exitEdge.to : exitEdge.from);
  return [...onTheWay.map(nodePoint), nodePoint(offRunway)];
}

/** Slows down evenly from touchdown speed to exit speed over the length of the roll. */
function landingSpeed(plane: Plane): number {
  const threshold = getNode(plane.arrival!.threshold);
  const end = plane.path[plane.path.length - 1];
  const total = Math.hypot(end.x - threshold.x, end.y - threshold.y);
  const done = Math.hypot(plane.x - threshold.x, plane.y - threshold.y);
  const t = Math.min(1, done / total);
  return SPEED.landingTouchdown + (SPEED.landingExit - SPEED.landingTouchdown) * t;
}

// ---------- movement helpers ----------

function setPath(plane: Plane, path: Waypoint[], speed: number) {
  plane.path = path;
  plane.next = 0;
  plane.speed = speed;
}

/** Moves along the path by `distance` px. Returns true when the end of the path is reached. */
function advance(plane: Plane, distance: number): boolean {
  let left = distance;
  while (plane.next < plane.path.length) {
    const target = plane.path[plane.next];
    const dx = target.x - plane.x;
    const dy = target.y - plane.y;
    const len = Math.hypot(dx, dy);
    if (len > 0) plane.heading = plane.reverse ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx);
    if (len > left) {
      plane.x += (dx / len) * left;
      plane.y += (dy / len) * left;
      return false;
    }
    plane.x = target.x;
    plane.y = target.y;
    if (target.node) plane.node = target.node;
    left -= len;
    plane.next++;
  }
  return true;
}

function startOrbit(plane: Plane) {
  const fix = getFix(plane.holdAt!);
  plane.orbit = { cx: fix.x, cy: fix.y, r: fix.radius ?? 24, angle: 0 };
}

/** Circles the holding fix (clockwise on screen). */
function circle(plane: Plane, dt: number) {
  const o = plane.orbit!;
  o.angle += (SPEED.air / o.r) * dt;
  plane.x = o.cx + o.r * Math.cos(o.angle);
  plane.y = o.cy + o.r * Math.sin(o.angle);
  plane.heading = o.angle + Math.PI / 2;
}

// ---------- small lookups ----------

const fixPoint = (id: string): Waypoint => {
  const f = getFix(id);
  return { x: f.x, y: f.y };
};
const nodePoint = (n: GraphNode): Waypoint => ({ x: n.x, y: n.y, node: n.id });

/** Direction of the take-off: from the line-up end towards the other end of the runway. */
function runwayHeading(plane: Plane): number {
  const far = getNode(plane.departure!.rollTowards);
  return Math.atan2(far.y - plane.y, far.x - plane.x);
}

/** Where a taxi route should start: the node it's at, or (if moving) the node it's heading to. */
function taxiStartNode(plane: Plane): string | null {
  if (plane.ac.phase === 'taxiIn') return plane.path[plane.next]?.node ?? plane.node;
  return plane.node;
}

/** Heading of an aircraft parked at a stand: nose towards the terminal. */
function noseHeading(stand: GraphNode): number {
  return { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[stand.nose ?? 'right'];
}
