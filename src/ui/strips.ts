/**
 * The flight-strip board, worked out from the world: which aircraft go in which bay, in what
 * order, and what each strip says. Like a real tower's strip board, the strips that need you
 * are on top. No React here, so it can be tested.
 */
import type { Phase } from '@/sim/aircraft';
import { MINIMUM_FUEL_SECONDS } from '@/sim/constants';
import { getNode } from '@/sim/klia';
import { isWaitingForYou } from '@/sim/radio';
import { LATE_DELAY, ON_TIME_DELAY } from '@/sim/score';
import type { Plane, World } from '@/sim/world';

export type Bay = 'ARRIVALS' | 'GROUND' | 'DEPARTURES';
export type Level = 'normal' | 'warn' | 'bad';

const BAY_OF: Record<Phase, Bay | null> = {
  approaching: 'ARRIVALS',
  holding: 'ARRIVALS',
  final: 'ARRIVALS',
  goAround: 'ARRIVALS',
  landing: 'GROUND',
  vacated: 'GROUND',
  taxiIn: 'GROUND',
  atGate: 'GROUND',
  pushback: 'GROUND',
  taxiOut: 'GROUND',
  holdingShort: 'DEPARTURES',
  linedUp: 'DEPARTURES',
  takeoff: 'DEPARTURES',
  climbOut: 'DEPARTURES',
  departed: null,
  diverted: null,
};
const BAYS: Bay[] = ['ARRIVALS', 'GROUND', 'DEPARTURES'];

/** True if the strip should be on top: the aircraft is waiting for a clearance from you. */
export const needsYou = (p: Plane) => isWaitingForYou(p) || p.ac.phase === 'linedUp';

/** The bays with their aircraft: needs-you first, then the longest delay first. */
export function stripBoard(world: World): { bay: Bay; planes: Plane[] }[] {
  const planes = [...world.planes.values()];
  return BAYS.map((bay) => ({
    bay,
    planes: planes
      .filter((p) => BAY_OF[p.ac.phase] === bay)
      .sort((a, b) => Number(needsYou(b)) - Number(needsYou(a)) || b.delay - a.delay),
  }));
}

/** The small second line of a strip: the most important thing about the aircraft right now. */
export function stripStatus(plane: Plane): { text: string; level: Level } {
  const { phase, fuelLeft, turnaroundLeft, gate } = plane.ac;
  if (plane.waitingFor) return { text: `WAIT ${plane.waitingFor}`, level: 'warn' };
  if (phase === 'approaching' || phase === 'holding' || phase === 'goAround')
    return {
      text: `FUEL ${Math.ceil(fuelLeft)}s`,
      level: fuelLeft < MINIMUM_FUEL_SECONDS ? 'bad' : 'normal',
    };
  if (phase === 'atGate' && turnaroundLeft > 0)
    return { text: `TURN ${Math.ceil(turnaroundLeft)}s`, level: 'normal' };
  if (gate) return { text: getNode(gate).name ?? '', level: 'normal' };
  return { text: '', level: 'normal' };
}

/** How late this leg is getting: hidden while small, amber once it can't be on time, red when late. */
export function delayBadge(plane: Plane): { text: string; level: Level } | null {
  if (plane.delay < 10) return null;
  const level = plane.delay > LATE_DELAY ? 'bad' : plane.delay > ON_TIME_DELAY ? 'warn' : 'normal';
  return { text: `+${Math.floor(plane.delay)}s`, level };
}

/** 412.3 seconds -> "06:53" (rounded up, so 00:00 only shows when time is really up) */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
