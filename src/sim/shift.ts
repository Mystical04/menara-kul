/**
 * One shift: a world plus its schedule. Departures are parked at their stands from the start;
 * arrivals appear at the edge of the map at their scheduled time.
 * Call `step()` once per tick, after `tick(world)`. Pure simulation code: no React.
 */
import { BASE_AIRPORT } from './airport';
import {
  FIRST_SHIFT,
  type ScheduledArrival,
  type ScheduledFlight,
  type ShiftConfig,
  makeSchedule,
} from './schedule';
import { type World, createWorld, spawnArrival, spawnParked } from './world';

export type Shift = {
  world: World;
  config: ShiftConfig;
  schedule: ScheduledFlight[];
  step: () => void; // spawns arrivals that are due
  isOver: () => boolean; // time is up, or there was a collision
};

export function createShift(base: ShiftConfig = FIRST_SHIFT, airport = BASE_AIRPORT): Shift {
  // a bigger airport gets more traffic (the golden rule: every unlock adds challenge too)
  const config = { ...base, arrivals: base.arrivals + airport.extraArrivals };
  const world = createWorld(airport, config.wind);
  const schedule = makeSchedule(config, world.runway); // routes for the runway the wind picked

  // departures: already parked, boarding; `at` is when their turnaround ends
  for (const f of schedule)
    if (f.kind === 'departure') spawnParked(world, f.callsign, f.gate, f.departure, f.at);

  const arrivals = schedule.filter((f): f is ScheduledArrival => f.kind === 'arrival');
  let next = 0; // index of the next arrival to appear

  function step() {
    while (next < arrivals.length && arrivals[next].at <= world.time) {
      const f = arrivals[next++];
      spawnArrival(world, f.callsign, f.arrival, undefined, f.departure);
    }
  }

  // the shift ends when the clock runs out, or straight away after a collision
  const isOver = () => world.collision !== null || world.time >= config.length;

  return { world, config, schedule, step, isOver };
}
