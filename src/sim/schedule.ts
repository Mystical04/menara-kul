/**
 * The flight schedule for one shift: which flights, when, from where, to which stand.
 * Made from a seed, so the same seed always gives the same shift.
 * Pure simulation code: no React.
 */
import { AIRLINES } from './airlines';
import { KLIA } from './klia';
import { type Random, createRandom, pick, pickWeighted, randomInt, shuffle } from './random';

/** A flight that appears at the edge of the map at `at` seconds, wanting to land. */
export type ScheduledArrival = {
  kind: 'arrival';
  callsign: string;
  at: number;
  arrival: string; // arrival route id, e.g. ARR_14R_W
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
};

/** Phase 3's one shift: 10 minutes on runway 14R. Tuned in task 3.6. */
export const FIRST_SHIFT: ShiftConfig = {
  seed: 1,
  length: 600,
  arrivals: 10,
  firstArrival: 5,
  lastArrival: 420,
  minArrivalGap: 30,
  departures: 3,
  firstDeparture: 20,
  lastDeparture: 240,
};

// only what's open in the MVP
const ARRIVAL_ROUTES = KLIA.airspace.arrivals.filter((a) => !a.requires).map((a) => a.id);
const DEPARTURE_ROUTES = KLIA.airspace.departures.filter((d) => !d.requires).map((d) => d.id);
const CONTACT_STANDS = KLIA.nodes.filter((n) => n.kind === 'stand' && !n.requires).map((n) => n.id);

/** Every flight of the shift, sorted by time. */
export function makeSchedule(config: ShiftConfig): ScheduledFlight[] {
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
      arrival: pick(rng, ARRIVAL_ROUTES),
      departure: pick(rng, DEPARTURE_ROUTES),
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
      departure: pick(rng, DEPARTURE_ROUTES),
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
