/**
 * Radio calls: what pilots say when they need you, and what you (the tower) say when you
 * give a command, with the pilot's read-back. Phrasing follows real ICAO R/T style.
 * Pure functions: no React.
 */
import type { Command } from './aircraft';
import { airlineByCode } from './airlines';
import { getNode } from './klia';
import type { Route } from './routing';
import { CALM, type Wind, spokenWind } from './runways';
import type { Plane } from './world';

/** How many calls the world keeps (older ones are dropped). */
export const RADIO_HISTORY = 50;

export type RadioCall = {
  time: number; // world time, real seconds
  planeId: string;
  speaker: 'pilot' | 'atc';
  text: string;
  request: boolean; // true = the pilot is waiting for you to act
};

/** Names for the game's holding fixes: NIPAR and KIDOT are real KLIA arrival fixes. */
const FIX_NAME: Record<string, string> = {
  HOLD_N: 'NIPAR',
  HOLD_S: 'KIDOT',
  HOLD_NE: 'GUNTA',
  HOLD_SE: 'DAMAR',
};

/** 'LKS214' -> 'LANGKASUKA 214' */
export function spokenCallsign(callsign: string): string {
  const airline = airlineByCode.get(callsign.slice(0, 3));
  return airline ? `${airline.telephony} ${callsign.slice(3)}` : callsign;
}

/** '14R' -> '14 Right' */
export function spokenRunway(end: string): string {
  const side = { L: ' Left', R: ' Right', C: ' Centre' }[end.slice(-1)] ?? '';
  return side ? end.slice(0, -1) + side : end;
}

/** Taxiway names along a route, without repeats or the stand: 'C7, D, T8' */
export function viaTaxiways(route: Route, skipName?: string): string {
  const names: string[] = [];
  for (const e of route.edges) {
    if (e.kind !== 'taxiway' || e.name === skipName) continue;
    if (names.at(-1) !== e.name) names.push(e.name);
  }
  return names.join(', ');
}

const runwayOf = (plane: Plane) => spokenRunway(plane.arrival?.end ?? plane.departure?.end ?? '');
const holdName = (plane: Plane) => FIX_NAME[plane.holdAt ?? ''] ?? plane.holdAt ?? 'the fix';

/** The holding point the departure waits at: 'C1' */
const holdingPointOf = (plane: Plane) => getNode(plane.departure!.holdingPoint).name;

// ---------- pilot calls (they need something) ----------

export type PilotSituation =
  | 'inbound' // first call on arrival
  | 'noClearance' // reached the final fix without a landing clearance
  | 'inHold' // started circling the holding fix
  | 'minimumFuel' // fuel is getting low
  | 'diverting' // fuel ran out: leaving for another airport
  | 'vacated' // off the runway, needs a stand
  | 'readyToPush' // turnaround finished
  | 'readyForDeparture' // waiting at the holding point
  | 'goingAround' // on short final with the runway not clear
  | 'tcas'; // the collision-avoidance system told the pilot to climb or descend

export function pilotCall(plane: Plane, situation: PilotSituation, time: number): RadioCall {
  const cs = spokenCallsign(plane.ac.callsign);
  const rwy = runwayOf(plane);
  const say = (text: string, request: boolean): RadioCall => ({
    time,
    planeId: plane.ac.id,
    speaker: 'pilot',
    text,
    request,
  });
  switch (situation) {
    case 'inbound':
      return say(`Lumpur Tower, ${cs}, inbound for runway ${rwy}.`, true);
    case 'noClearance':
      return say(`${cs}, no landing clearance, proceeding to ${holdName(plane)} to hold.`, true);
    case 'inHold':
      return say(`${cs}, established in the hold at ${holdName(plane)}.`, true);
    case 'minimumFuel':
      return say(`${cs}, minimum fuel.`, true);
    case 'diverting':
      return say(`${cs}, unable further holding, diverting to Penang.`, false);
    case 'vacated':
      return say(
        `Lumpur Ground, ${cs}, runway vacated via ${plane.arrival!.exit}, request taxi to stand.`,
        true,
      );
    case 'readyToPush':
      return say(
        `Lumpur Ground, ${cs}, stand ${getNode(plane.ac.gate!).name}, request push and start.`,
        true,
      );
    case 'readyForDeparture':
      return say(
        `Lumpur Tower, ${cs}, holding point ${holdingPointOf(plane)}, ready for departure.`,
        true,
      );
    case 'goingAround':
      return say(`${cs}, going around, runway not clear.`, false);
    case 'tcas':
      return say(`${cs}, TCAS RA.`, false);
  }
}

// ---------- tower instructions + pilot read-backs (you gave a command) ----------

/**
 * The instruction for a command, and the pilot's read-back.
 * `route` is needed for taxi instructions ("via D, T8"), `wind` for landing and take-off.
 */
export function atcCalls(
  plane: Plane,
  command: Command,
  time: number,
  route?: Route | null,
  wind: Wind = CALM,
): RadioCall[] {
  const cs = spokenCallsign(plane.ac.callsign);
  const rwy = runwayOf(plane);
  const windNow = spokenWind(wind);
  const pair = (instruction: string, readback: string): RadioCall[] => [
    { time, planeId: plane.ac.id, speaker: 'atc', text: `${cs}, ${instruction}`, request: false },
    { time, planeId: plane.ac.id, speaker: 'pilot', text: `${readback}, ${cs}.`, request: false },
  ];
  switch (command.type) {
    case 'land':
      return pair(`runway ${rwy}, ${windNow}, cleared to land.`, `Cleared to land runway ${rwy}`);
    case 'hold':
      return pair(
        `hold at ${holdName(plane)} as published.`,
        `Hold at ${holdName(plane)} as published`,
      );
    case 'goAround':
      return pair('go around, I say again, go around.', 'Going around');
    case 'taxiToGate': {
      const stand = getNode(command.gate).name;
      const via = route ? viaTaxiways(route) : '';
      const clearance = `taxi to stand ${stand}${via ? ` via ${via}` : ''}`;
      return pair(`${clearance}.`, `T${clearance.slice(1)}`);
    }
    case 'holdPosition':
      return pair('hold position.', 'Holding');
    case 'continueTaxi':
      return pair('continue taxi.', 'Continuing taxi');
    case 'pushBack':
      return pair('push and start approved.', 'Push and start approved');
    case 'lineUp':
      return pair(`runway ${rwy}, line up and wait.`, `Line up and wait runway ${rwy}`);
    case 'clearedForTakeoff':
      return pair(
        `runway ${rwy}, ${windNow}, cleared for take-off.`,
        `Cleared for take-off runway ${rwy}`,
      );
  }
}

/** The taxi-out clearance the ground controller gives automatically after push-back. */
export function taxiOutCalls(plane: Plane, route: Route | null, time: number): RadioCall[] {
  const cs = spokenCallsign(plane.ac.callsign);
  const hp = holdingPointOf(plane);
  const via = route ? viaTaxiways(route, hp) : '';
  const clearance = `taxi to holding point ${hp}, runway ${runwayOf(plane)}${via ? `, via ${via}` : ''}`;
  return [
    { time, planeId: plane.ac.id, speaker: 'atc', text: `${cs}, ${clearance}.`, request: false },
    {
      time,
      planeId: plane.ac.id,
      speaker: 'pilot',
      text: `T${clearance.slice(1)}, ${cs}.`,
      request: false,
    },
  ];
}

/** True while this plane is waiting for the player to do something. */
export function isWaitingForYou(plane: Plane): boolean {
  const { phase, turnaroundLeft } = plane.ac;
  return (
    phase === 'approaching' ||
    phase === 'holding' ||
    phase === 'vacated' ||
    phase === 'holdingShort' ||
    (phase === 'atGate' && turnaroundLeft === 0)
  );
}
