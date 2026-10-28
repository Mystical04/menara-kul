/**
 * Wind, and which runway end it puts in use. Aircraft take off and land INTO the wind, so the
 * end with the most headwind is the one in use; on a calm day it's the first end listed (14R).
 * Pure simulation code: no React.
 */
import { type Airport, BASE_AIRPORT, isOpenArea } from './airport';
import type { ArrivalRoute, DepartureRoute } from './graphTypes';
import { KLIA } from './klia';

/** Where the wind blows FROM, in degrees (like a weather report), and how strong it is. */
export type Wind = { from: number; knots: number };

export const CALM: Wind = { from: 0, knots: 0 };

/** One end of a runway, with everything a shift needs to use it. */
export type RunwayEnd = {
  runway: string; // runway id, e.g. RWY_14R_32L
  name: string; // '14R'
  heading: number; // degrees the aircraft point when using it: 14R -> 140
  towards: 'east' | 'west'; // which way they land and take off on the map
  holdingPoint: string; // departures wait here
  exit: string; // landings leave the runway by this taxiway
  arrivals: ArrivalRoute[]; // the approaches to this end
  departures: DepartureRoute[]; // the climb-outs from this end
};

/** Every runway end that has its holding point and exit set up (see tools/map/klia-layout.json). */
export const RUNWAY_ENDS: RunwayEnd[] = KLIA.runways.flatMap((r) =>
  r.ends.flatMap((e) =>
    e.holdingPoint && e.exit
      ? [
          {
            runway: r.id,
            name: e.name,
            heading: parseInt(e.name, 10) * 10, // runway numbers are the heading in tens of degrees
            towards: e.heading,
            holdingPoint: e.holdingPoint,
            exit: e.exit,
            arrivals: KLIA.airspace.arrivals.filter((a) => a.runway === r.id && a.end === e.name),
            departures: KLIA.airspace.departures.filter(
              (d) => d.runway === r.id && d.end === e.name,
            ),
          },
        ]
      : [],
  ),
);

export function runwayEnd(name: string): RunwayEnd {
  const end = RUNWAY_ENDS.find((e) => e.name === name);
  if (!end) throw new Error(`Unknown runway end ${name}`);
  return end;
}

/** Knots of wind straight down the runway from the front. Negative = a tailwind. */
export function headwind(end: RunwayEnd, wind: Wind): number {
  return wind.knots * Math.cos(((wind.from - end.heading) * Math.PI) / 180);
}

/** The open runway end with the most headwind (the first one on a tie, e.g. calm). */
export function runwayForWind(wind: Wind, airport: Airport = BASE_AIRPORT): RunwayEnd {
  const open = RUNWAY_ENDS.filter((e) => isOpenArea(airport, runwayRequires(e.runway)));
  return open.reduce((best, end) => (headwind(end, wind) > headwind(best, wind) ? end : best));
}

const runwayRequires = (id: string) => KLIA.runways.find((r) => r.id === id)?.requires;

/** For the screen: '320° 12KT', or 'CALM'. */
export function windText(wind: Wind): string {
  if (wind.knots < 1) return 'CALM';
  return `${String(wind.from).padStart(3, '0')}° ${Math.round(wind.knots)}KT`;
}

/** For the radio: 'wind 320 degrees 12 knots', or 'wind calm'. */
export function spokenWind(wind: Wind): string {
  if (wind.knots < 1) return 'wind calm';
  return `wind ${String(wind.from).padStart(3, '0')} degrees ${Math.round(wind.knots)} knots`;
}
