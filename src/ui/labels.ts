import type { CommandType, Phase } from '@/sim/aircraft';

/** What the flight strip shows for each phase (ATC style: short, uppercase). */
export const PHASE_LABEL: Record<Phase, string> = {
  approaching: 'APPROACH',
  holding: 'HOLDING',
  final: 'FINAL',
  goAround: 'GO-AROUND',
  landing: 'LANDING',
  vacated: 'VACATED',
  taxiIn: 'TAXI IN',
  atGate: 'AT GATE',
  pushback: 'PUSHBACK',
  taxiOut: 'TAXI OUT',
  holdingShort: 'HOLD SHORT',
  linedUp: 'LINED UP',
  takeoff: 'TAKE-OFF',
  climbOut: 'CLIMB OUT',
  departed: 'DEPARTED',
  diverted: 'DIVERTED',
};

/** Text on each command button. */
export const COMMAND_LABEL: Record<CommandType, string> = {
  land: 'LAND',
  hold: 'HOLD',
  goAround: 'GO AROUND',
  taxiToGate: 'TAXI TO GATE',
  holdPosition: 'HOLD POSITION',
  continueTaxi: 'CONTINUE',
  pushBack: 'PUSH BACK',
  lineUp: 'LINE UP',
  clearedForTakeoff: 'TAKE OFF',
};
