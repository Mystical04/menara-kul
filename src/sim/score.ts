/**
 * Scoring a shift, worked out from the world's log (so it can be shown live by the HUD too).
 * Every flight has up to two legs: the arrival (ends at block-in on the stand) and the
 * departure (ends at wheels-up). A leg is ON TIME if it waited 30 s or less for you or for
 * traffic, LATE if it waited more than 90 s. Pure simulation code: no React.
 */
import type { ScheduledFlight } from './schedule';
import type { World, WorldEvent } from './world';

export const POINTS = {
  landing: 100,
  departure: 100,
  onTime: 50, // per leg
  late: -50, // per leg
  goAround: -50, // yours or the pilot's ("runway not clear")
  diversion: -300,
  nearMiss: -200, // loss of separation in the air, or too close on the ground
  runwayIncursion: -300,
};
export const ON_TIME_DELAY = 30; // seconds of waiting a leg can have and still be on time
export const LATE_DELAY = 90; // more waiting than this and the leg is late
export const STAR_LEVELS = [0.4, 0.65, 0.85]; // share of the best possible score for 1, 2, 3 stars

export type ScoreLine = { label: string; count: number; points: number };

export type ShiftScore = {
  points: number;
  best: number; // every scheduled flight handled, every leg on time
  stars: 0 | 1 | 2 | 3;
  lines: ScoreLine[]; // the breakdown, for the end-of-shift screen
  onTimeRate: number; // 0..1 of finished legs
  handedOver: number; // aircraft still on the map: the next shift takes them over
  collision: boolean;
};

export function scoreShift(world: World, schedule: ScheduledFlight[]): ShiftScore {
  const count = (...types: WorldEvent['type'][]) =>
    world.log.filter((e) => types.includes(e.type)).length;
  const legs = world.log.filter((e) => e.delay !== undefined);
  const onTime = legs.filter((e) => e.delay! <= ON_TIME_DELAY).length;
  const late = legs.filter((e) => e.delay! > LATE_DELAY).length;

  const line = (label: string, n: number, each: number): ScoreLine => ({
    label,
    count: n,
    points: n * each,
  });
  const lines = [
    line('Landings', count('touchdown'), POINTS.landing),
    line('Departures', count('airborne'), POINTS.departure),
    line('On time', onTime, POINTS.onTime),
    line('Late', late, POINTS.late),
    line('Go-arounds', count('goAround', 'runwayNotClear'), POINTS.goAround),
    line('Diversions', count('fuelOut'), POINTS.diversion),
    line('Near-misses', count('separationLost', 'taxiConflict'), POINTS.nearMiss),
    line('Runway incursions', count('runwayIncursion'), POINTS.runwayIncursion),
  ];
  const points = lines.reduce((sum, l) => sum + l.points, 0);

  const departureLeg = POINTS.departure + POINTS.onTime;
  const arrivalLeg = POINTS.landing + POINTS.onTime;
  const best = schedule.reduce(
    (sum, f) => sum + departureLeg + (f.kind === 'arrival' ? arrivalLeg : 0),
    0,
  );

  const collision = world.collision !== null;
  const share = points / best;
  const stars = collision
    ? 0
    : (STAR_LEVELS.filter((level) => share >= level).length as 0 | 1 | 2 | 3);

  return {
    points,
    best,
    stars,
    lines,
    onTimeRate: legs.length ? onTime / legs.length : 1,
    handedOver: world.planes.size,
    collision,
  };
}
