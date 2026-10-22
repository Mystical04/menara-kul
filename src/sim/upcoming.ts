/**
 * The schedule board: flights that haven't happened yet, soonest first.
 *   arrival   = appears at the edge of the map in `in` seconds, from direction `where` (W, NW, SW)
 *   departure = finishes its turnaround in `in` seconds at gate `where`, then asks to push
 * Once a flight's moment has passed it drops off: it's on the map and on the radio by then.
 * Pure simulation code: no React.
 */
import { KLIA, getNode } from './klia';
import type { Shift } from './shift';

export type UpcomingFlight = {
  kind: 'arrival' | 'departure';
  callsign: string;
  in: number; // seconds until it happens
  where: string; // arrival: entry direction; departure: gate name
  planeId: string | null; // departures are already parked, so they can be selected
};

export function upcomingFlights(shift: Shift): UpcomingFlight[] {
  const { world } = shift;
  return shift.schedule
    .filter((f) => f.at > world.time)
    .sort((a, b) => a.at - b.at)
    .map((f) => {
      if (f.kind === 'arrival') {
        const entry = KLIA.airspace.arrivals.find((a) => a.id === f.arrival)?.route[0] ?? '';
        return {
          kind: 'arrival',
          callsign: f.callsign,
          in: f.at - world.time,
          where: entry.replace('ENTRY_', ''),
          planeId: null,
        };
      }
      const parked = [...world.planes.values()].find((p) => p.ac.callsign === f.callsign);
      return {
        kind: 'departure',
        callsign: f.callsign,
        in: f.at - world.time,
        where: getNode(f.gate).name ?? f.gate,
        planeId: parked?.ac.id ?? null,
      };
    });
}

/** 75 -> '1:15' */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
