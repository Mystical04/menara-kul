import {
  type Aircraft,
  type Command,
  applyCommand,
  applyEvent,
  availableCommands,
  isFinished,
  newArrival,
  newParked,
} from '../src/sim/aircraft';

/** Gives a command that must succeed, and returns the new aircraft. */
function give(ac: Aircraft, command: Command): Aircraft {
  const result = applyCommand(ac, command);
  if (!result.ok) throw new Error(`Expected ${command.type} to work, got: ${result.reason}`);
  return result.aircraft;
}
const commandTypes = (ac: Aircraft) => availableCommands(ac).map((c) => c.type);

describe('aircraft state machine', () => {
  it('runs a full arrival-to-departure cycle', () => {
    let ac = newArrival('a1', 'LKS214', 90);
    ac = give(ac, { type: 'land' });
    expect(ac.phase).toBe('final');
    ac = applyEvent(ac, { type: 'touchdown' });
    ac = applyEvent(ac, { type: 'vacatedRunway' });
    expect(ac.phase).toBe('vacated');
    ac = give(ac, { type: 'taxiToGate', gate: 'STAND_A3' });
    expect(ac).toMatchObject({ phase: 'taxiIn', gate: 'STAND_A3' });
    ac = applyEvent(ac, { type: 'arrivedAtGate', turnaround: 60 });
    expect(ac).toMatchObject({ phase: 'atGate', turnaroundLeft: 60 });
    ac = { ...ac, turnaroundLeft: 0 }; // (the world's tick counts this down in task 2.3)
    ac = give(ac, { type: 'pushBack' });
    expect(ac).toMatchObject({ phase: 'pushback', gate: 'STAND_A3' }); // still on the stand
    ac = applyEvent(ac, { type: 'pushbackDone' });
    expect(ac).toMatchObject({ phase: 'taxiOut', gate: null }); // now the stand is free
    ac = applyEvent(ac, { type: 'reachedHoldingPoint' });
    ac = give(ac, { type: 'lineUp' });
    ac = give(ac, { type: 'clearedForTakeoff' });
    ac = applyEvent(ac, { type: 'airborne' });
    ac = applyEvent(ac, { type: 'leftMap' });
    expect(ac.phase).toBe('departed');
    expect(isFinished(ac)).toBe(true);
  });

  it('shows only the commands from the design doc for each phase', () => {
    expect(commandTypes(newArrival('a', 'X1', 90))).toEqual(['land', 'hold']);
    expect(commandTypes({ ...newArrival('a', 'X1', 90), phase: 'holding' })).toEqual(['land']);
    expect(commandTypes({ ...newArrival('a', 'X1', 90), phase: 'final' })).toEqual(['goAround']);
    expect(commandTypes({ ...newArrival('a', 'X1', 90), phase: 'landing' })).toEqual([]);
    expect(commandTypes(newParked('d', 'X2', 'STAND_A5', 0))).toEqual(['pushBack']);
    expect(commandTypes({ ...newParked('d', 'X2', 'STAND_A5', 0), phase: 'holdingShort' })).toEqual(
      ['lineUp'],
    );
    expect(commandTypes({ ...newParked('d', 'X2', 'STAND_A5', 0), phase: 'linedUp' })).toEqual([
      'clearedForTakeoff',
    ]);
  });

  it('rejects commands in the wrong phase, with a reason', () => {
    const result = applyCommand(newArrival('a', 'X1', 90), { type: 'pushBack' });
    expect(result).toEqual({ ok: false, reason: 'Not possible while approaching' });
  });

  it('blocks push-back until the turnaround is finished', () => {
    const parked = newParked('d', 'X2', 'STAND_A5', 45);
    expect(applyCommand(parked, { type: 'pushBack' })).toEqual({
      ok: false,
      reason: 'Turnaround not finished',
    });
    expect(availableCommands(parked)).toEqual([
      { type: 'pushBack', enabled: false, reason: 'Turnaround not finished' },
    ]);
    expect(applyCommand({ ...parked, turnaroundLeft: 0 }, { type: 'pushBack' }).ok).toBe(true);
  });

  it('lets a taxiing aircraft stop and continue', () => {
    let ac: Aircraft = { ...newArrival('a', 'X1', 90), phase: 'taxiIn', gate: 'STAND_A3' };
    ac = give(ac, { type: 'holdPosition' });
    expect(ac).toMatchObject({ phase: 'taxiIn', stopped: true });
    expect(applyCommand(ac, { type: 'holdPosition' }).ok).toBe(false);
    ac = give(ac, { type: 'continueTaxi' });
    expect(ac.stopped).toBe(false);
  });

  it('can change gate while taxiing in', () => {
    let ac: Aircraft = { ...newArrival('a', 'X1', 90), phase: 'taxiIn', gate: 'STAND_A3' };
    ac = give(ac, { type: 'taxiToGate', gate: 'STAND_A9' });
    expect(ac.gate).toBe('STAND_A9');
  });

  it('rejects taxiing to something that is not a gate', () => {
    const ac: Aircraft = { ...newArrival('a', 'X1', 90), phase: 'vacated' };
    expect(applyCommand(ac, { type: 'taxiToGate', gate: 'HP_C1' })).toEqual({
      ok: false,
      reason: 'Not a gate',
    });
  });

  it('handles a go-around: final -> go-around -> holding -> cleared again', () => {
    let ac = give(newArrival('a', 'X1', 90), { type: 'land' });
    ac = give(ac, { type: 'goAround' });
    expect(ac.phase).toBe('goAround');
    ac = applyEvent(ac, { type: 'missedApproachDone' });
    expect(ac.phase).toBe('holding');
    ac = give(ac, { type: 'land' });
    expect(ac.phase).toBe('final');
  });

  it('diverts an aircraft that runs out of fuel in the air', () => {
    const holding = give(newArrival('a', 'X1', 90), { type: 'hold' });
    expect(applyEvent(holding, { type: 'fuelOut' }).phase).toBe('diverted');
  });

  it('throws on an impossible event (a simulation bug)', () => {
    const taxiing: Aircraft = { ...newArrival('a', 'X1', 90), phase: 'taxiIn' };
    expect(() => applyEvent(taxiing, { type: 'fuelOut' })).toThrow(
      'event fuelOut is not valid while taxiIn',
    );
  });

  it('never changes the aircraft it was given', () => {
    const original = newArrival('a', 'X1', 90);
    const copy = { ...original };
    applyCommand(original, { type: 'land' });
    applyEvent({ ...original, phase: 'final' }, { type: 'touchdown' });
    expect(original).toEqual(copy);
  });
});
