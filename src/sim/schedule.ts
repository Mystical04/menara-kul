/**
 * The flight schedule for one shift: which flights, when, from where, to which stand.
 * Made from a seed, so the same seed always gives the same shift.
 * Pure simulation code: no React.
 */
import balance from '../../data/balance.json';

import { AIRLINES } from './airlines';
import { KLIA } from './klia';
import { type Random, createRandom, pick, pickWeighted, randomInt, shuffle } from './random';
import { type RunwayEnd, type Wind, runwayForWind } from './runways';

/** A flight that appears at the edge of the map at `at` seconds, wanting to land. */
export type ScheduledArrival = {
  kind: 'arrival';
  callsign: string;
  at: number;
  arrival: string; // arrival route id, e.g. ARR_14R_W (always to the runway end in use)
  departure: string; // the route it leaves by after its turnaround
};

/** A flight parked at a stand from the start of the shift, ready to push at `at` seconds. */
export type ScheduledDeparture = {
  kind: 'departure';
  callsign: string;
  at: number;
  gate: string; // stand node id, e.g. STAND_A7
  departure: string;
};

export type ScheduledFlight = ScheduledArrival | ScheduledDeparture;

export type ShiftConfig = {
  seed: number;
  length: number; // seconds of real time
  arrivals: number;
  firstArrival: number; // seconds
  lastArrival: number; // no new arrivals after this, so they can land before the shift ends
  minArrivalGap: number; // seconds between two arrivals appearing, at least
  departures: number; // aircraft parked at the start (each also takes up a stand)
  firstDeparture: number;
  lastDeparture: number;
  wind: Wind; // sets the runway end in use for the whole shift
};

/** Phase 3's one shift: 10 minutes on runway 14R (the numbers are in data/balance.json). */
export const FIRST_SHIFT: ShiftConfig = balance.firstShift;

// only what's open in the MVP
const CONTACT_STANDS = KLIA.nodes.filter((n) => n.kind === 'stand' && !n.requires).map((n) => n.id);

/** Every flight of the shift, sorted by time. Routes are the ones for `runway`. */
export function makeSchedule(
  config: ShiftConfig,
  runway: RunwayEnd = runwayForWind(config.wind),
): ScheduledFlight[] {
  // the routes of the runway end in use (only what's open in the MVP)
  const arrivalRoutes = runway.arrivals.filter((a) => !a.requires).map((a) => a.id);
  const departureRoutes = runway.departures.filter((d) => !d.requires).map((d) => d.id);
  if (config.departures > CONTACT_STANDS.length)
    throw new Error(`Only ${CONTACT_STANDS.length} stands for ${config.departures} departures`);

  const rng = createRandom(config.seed);
  const callsigns = new Set<string>();
  const newCallsign = () => {
    let callsign: string;
    do callsign = pickWeighted(rng, AIRLINES).code + flightNumber(rng);
    while (callsigns.has(callsign));
    callsigns.add(callsign);
    return callsign;
  };

  const flights: ScheduledFlight[] = [];
  const arrivalTimes = spread(
    rng,
    config.arrivals,
    config.firstArrival,
    config.lastArrival,
    config.minArrivalGap,
  );
  for (const at of arrivalTimes)
    flights.push({
      kind: 'arrival',
      callsign: newCallsign(),
      at,
      arrival: pick(rng, arrivalRoutes),
      departure: pick(rng, departureRoutes),
    });

  const gates = shuffle(rng, CONTACT_STANDS);
  const departureTimes = spread(
    rng,
    config.departures,
    config.firstDeparture,
    config.lastDeparture,
    0,
  );
  departureTimes.forEach((at, i) =>
    flights.push({
      kind: 'departure',
      callsign: newCallsign(),
      at,
      gate: gates[i],
      departure: pick(rng, departureRoutes),
    }),
  );

  return flights.sort((a, b) => a.at - b.at);
}

/** Most flight numbers have 3 digits; some have 4. */
function flightNumber(rng: Random): number {
  return rng() < 0.8 ? randomInt(rng, 100, 999) : randomInt(rng, 1000, 2999);
}

/**
 * `count` whole-second times from `first` to `last`: evenly spaced, nudged a little at random,
 * and never closer than `minGap` (so arrivals don't appear on top of each other).
 */
export function spread(
  rng: Random,
  count: number,
  first: number,
  last: number,
  minGap: number,
): number[] {
  if (count <= 0) return [];
  if (count === 1) return [first];
  const slot = (last - first) / (count - 1);
  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    const nudge = (rng() - 0.5) * slot * 0.6; // up to 30% of a slot either way
    const t = Math.round(Math.min(last, Math.max(first, first + i * slot + nudge)));
    times.push(i === 0 ? t : Math.max(t, times[i - 1] + minGap));
  }
  return times;
}
