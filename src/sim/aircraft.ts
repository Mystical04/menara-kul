/**
 * Aircraft state machine: which phase a plane is in, which commands the player can give
 * in that phase, and which automatic events move it on. Pure rules, no movement or drawing.
 */

export type Phase =
  | 'approaching' // flying the arrival route, not cleared yet
  | 'holding' // circling a holding fix
  | 'final' // cleared to land, flying down the final approach
  | 'goAround' // missed approach, flying back to the hold
  | 'landing' // on the runway, slowing down
  | 'vacated' // off the runway at an exit, waiting for a taxi clearance
  | 'taxiIn' // taxiing to its gate
  | 'atGate' // parked; turnaround timer running
  | 'pushback' // being pushed back onto the taxilane
  | 'taxiOut' // taxiing to the runway holding point
  | 'holdingShort' // stopped at the holding point
  | 'linedUp' // on the runway, waiting for take-off clearance
  | 'takeoff' // take-off roll
  | 'climbOut' // flying the departure route
  | 'departed' // left the map (done)
  | 'diverted'; // ran out of holding fuel (done, with a penalty)

export type Command =
  | { type: 'land' }
  | { type: 'hold' }
  | { type: 'goAround' }
  | { type: 'taxiToGate'; gate: string } // gate = stand node id, e.g. 'STAND_A3'
  | { type: 'holdPosition' }
  | { type: 'continueTaxi' }
  | { type: 'pushBack' }
  | { type: 'lineUp' }
  | { type: 'clearedForTakeoff' };

export type CommandType = Command['type'];

/** Things the simulation reports by itself (the player doesn't trigger these). */
export type SimEvent =
  | { type: 'touchdown' }
  | { type: 'vacatedRunway' }
  | { type: 'arrivedAtGate'; turnaround: number } // turnaround = seconds of game time
  | { type: 'pushbackDone' }
  | { type: 'reachedHoldingPoint' }
  | { type: 'airborne' }
  | { type: 'leftMap' }
  | { type: 'missedApproachDone' }
  | { type: 'fuelOut' };

export type Aircraft = {
  id: string;
  callsign: string; // e.g. 'LKS214'
  phase: Phase;
  gate: string | null; // assigned stand node id
  stopped: boolean; // true = holding position on a taxiway
  turnaroundLeft: number; // seconds of game time until it can push back
  fuelLeft: number; // seconds of holding fuel left (arrivals)
};

// ---------- the rules ----------

type CommandRule = {
  from: Phase[]; // phases where the command is allowed
  to: Phase | null; // phase afterwards (null = stay in the same phase)
  guard?: (ac: Aircraft) => string | null; // extra condition: returns why it's blocked, or null if OK
};

const COMMAND_RULES: Record<CommandType, CommandRule> = {
  land: { from: ['approaching', 'holding'], to: 'final' },
  hold: { from: ['approaching'], to: 'holding' },
  goAround: { from: ['final'], to: 'goAround' },
  taxiToGate: { from: ['vacated', 'taxiIn'], to: 'taxiIn' }, // taxiIn too: lets you change the gate
  holdPosition: {
    from: ['taxiIn', 'taxiOut'],
    to: null,
    guard: (ac) => (ac.stopped ? 'Already holding position' : null),
  },
  continueTaxi: {
    from: ['taxiIn', 'taxiOut'],
    to: null,
    guard: (ac) => (ac.stopped ? null : 'Already taxiing'),
  },
  pushBack: {
    from: ['atGate'],
    to: 'pushback',
    guard: (ac) => (ac.turnaroundLeft > 0 ? 'Turnaround not finished' : null),
  },
  lineUp: { from: ['holdingShort'], to: 'linedUp' },
  clearedForTakeoff: { from: ['linedUp'], to: 'takeoff' },
};

const EVENT_RULES: Record<SimEvent['type'], { from: Phase[]; to: Phase }> = {
  touchdown: { from: ['final'], to: 'landing' },
  vacatedRunway: { from: ['landing'], to: 'vacated' },
  arrivedAtGate: { from: ['taxiIn'], to: 'atGate' },
  pushbackDone: { from: ['pushback'], to: 'taxiOut' },
  reachedHoldingPoint: { from: ['taxiOut'], to: 'holdingShort' },
  airborne: { from: ['takeoff'], to: 'climbOut' },
  leftMap: { from: ['climbOut'], to: 'departed' },
  missedApproachDone: { from: ['goAround'], to: 'holding' },
  fuelOut: { from: ['approaching', 'holding', 'goAround'], to: 'diverted' },
};

// ---------- using the rules ----------

export type CommandResult = { ok: true; aircraft: Aircraft } | { ok: false; reason: string };

/** Why this command can't be given right now, or null if it can. */
export function blockedReason(ac: Aircraft, command: Command): string | null {
  const rule = COMMAND_RULES[command.type];
  if (!rule.from.includes(ac.phase)) return `Not possible while ${ac.phase}`;
  if (command.type === 'taxiToGate' && !command.gate.startsWith('STAND_')) return 'Not a gate';
  return rule.guard?.(ac) ?? null;
}

/** Gives a player command. Returns a NEW aircraft object; the original is not changed. */
export function applyCommand(ac: Aircraft, command: Command): CommandResult {
  const reason = blockedReason(ac, command);
  if (reason) return { ok: false, reason };

  const next: Aircraft = { ...ac, phase: COMMAND_RULES[command.type].to ?? ac.phase };
  switch (command.type) {
    case 'taxiToGate':
      next.gate = command.gate;
      next.stopped = false;
      break;
    case 'holdPosition':
      next.stopped = true;
      break;
    case 'continueTaxi':
      next.stopped = false;
      break;
    case 'pushBack':
      next.gate = null; // the gate is free as soon as the aircraft leaves it
      break;
  }
  return { ok: true, aircraft: next };
}

/** Applies an automatic event. An event in the wrong phase is a bug in the simulation, so it throws. */
export function applyEvent(ac: Aircraft, event: SimEvent): Aircraft {
  const rule = EVENT_RULES[event.type];
  if (!rule.from.includes(ac.phase)) {
    throw new Error(`${ac.callsign}: event ${event.type} is not valid while ${ac.phase}`);
  }
  const next: Aircraft = { ...ac, phase: rule.to };
  if (event.type === 'arrivedAtGate') {
    next.turnaroundLeft = event.turnaround;
    next.stopped = false;
  }
  if (event.type === 'pushbackDone') next.stopped = false;
  return next;
}

/** Commands the command panel should show for this aircraft (allowed in its current phase). */
export function availableCommands(
  ac: Aircraft,
): { type: CommandType; enabled: boolean; reason: string | null }[] {
  return (Object.keys(COMMAND_RULES) as CommandType[])
    .filter((type) => COMMAND_RULES[type].from.includes(ac.phase))
    .map((type) => {
      // taxiToGate needs a gate; check the phase/guard rules with a placeholder gate
      const command = (type === 'taxiToGate' ? { type, gate: 'STAND_?' } : { type }) as Command;
      const reason = blockedReason(ac, command);
      return { type, enabled: reason === null, reason };
    });
}

/** True when the aircraft has left the game (removed from the map). */
export const isFinished = (ac: Aircraft) => ac.phase === 'departed' || ac.phase === 'diverted';

/** A new arrival, as it appears at the radar edge. */
export function newArrival(id: string, callsign: string, fuelSeconds: number): Aircraft {
  return {
    id,
    callsign,
    phase: 'approaching',
    gate: null,
    stopped: false,
    turnaroundLeft: 0,
    fuelLeft: fuelSeconds,
  };
}

/** An aircraft already parked at a gate when the shift starts (a departure). */
export function newParked(
  id: string,
  callsign: string,
  gate: string,
  turnaroundSeconds: number,
): Aircraft {
  return {
    id,
    callsign,
    phase: 'atGate',
    gate,
    stopped: false,
    turnaroundLeft: turnaroundSeconds,
    fuelLeft: 0,
  };
}
