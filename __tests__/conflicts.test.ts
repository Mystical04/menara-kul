import { planesInConflict } from '../src/sim/conflicts';
import {
  type Plane,
  type World,
  createWorld,
  giveCommand,
  spawnArrival,
  spawnParked,
  tick,
} from '../src/sim/world';

function runUntil(world: World, done: () => boolean, maxSeconds = 300) {
  const start = world.time;
  while (!done()) {
    if (world.collision) throw new Error('Unexpected collision');
    if (world.time - start > maxSeconds) throw new Error(`Timed out after ${maxSeconds}s`);
    tick(world);
  }
}
const ok = (result: { ok: boolean }) => expect(result).toEqual({ ok: true });
const events = (world: World, type: string) => world.log.filter((e) => e.type === type);
const conflictsIn = (world: World) =>
  world.log.filter((e) => ['separationLost', 'taxiConflict', 'collision'].includes(e.type));

/** A departure from `gate`, pushed back and waiting at holding point C1. */
function departureAtHoldingPoint(world: World, callsign: string, gate = 'STAND_A9'): Plane {
  const plane = spawnParked(world, callsign, gate, 'DEP_14R_E', 0);
  ok(giveCommand(world, plane.ac.id, { type: 'pushBack' }));
  runUntil(world, () => plane.ac.phase === 'holdingShort');
  return plane;
}

describe('runway', () => {
  it('a pilot on short final goes around on their own if the runway is not clear', () => {
    const world = createWorld();
    const departure = departureAtHoldingPoint(world, 'SLT37');
    ok(giveCommand(world, departure.ac.id, { type: 'lineUp' })); // ...and never cleared for take-off

    const arrival = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, arrival.ac.id, { type: 'land' }));
    runUntil(world, () => arrival.ac.phase === 'goAround');

    expect(events(world, 'runwayNotClear')).toHaveLength(1);
    expect(world.radio.at(-1)!.text).toBe('LANGKASUKA 214, going around, runway not clear.');
    expect(conflictsIn(world)).toEqual([]);
  });

  it('two aircraft on the runway is an incursion; taking off into a stopped aircraft is a collision', () => {
    const world = createWorld();
    const departure = departureAtHoldingPoint(world, 'SLT37');

    // LKS214 lands and sits at the end of the exit, waiting for a taxi clearance it never gets...
    const first = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, first.ac.id, { type: 'land' }));
    runUntil(world, () => first.ac.phase === 'vacated');
    // ...so RIMBA 602 stops behind it, still on the runway
    const second = spawnArrival(world, 'RMB602', 'ARR_14R_W');
    ok(giveCommand(world, second.ac.id, { type: 'land' }));
    runUntil(world, () => second.waitingFor === 'LKS214');
    expect(second.ac.phase).toBe('landing');

    ok(giveCommand(world, departure.ac.id, { type: 'lineUp' }));
    tick(world);
    expect(events(world, 'runwayIncursion')).toHaveLength(1);

    ok(giveCommand(world, departure.ac.id, { type: 'clearedForTakeoff' }));
    for (let i = 0; i < 600 && !world.collision; i++) tick(world);
    expect(world.collision?.planeIds.sort()).toEqual([second.ac.id, departure.ac.id].sort());
    expect(events(world, 'collision')).toHaveLength(1);

    const frozen = world.time;
    tick(world);
    expect(world.time).toBe(frozen); // after a collision nothing moves...
    expect(giveCommand(world, first.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' })).toEqual({
      ok: false,
      reason: 'Shift over', // ...and nobody takes commands any more
    });
  });
});

describe('ground', () => {
  it('a push-back waits while an arrival taxis up the taxilane towards it', () => {
    const world = createWorld();
    const arrival = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, arrival.ac.id, { type: 'land' }));
    runUntil(world, () => arrival.ac.phase === 'vacated');
    ok(giveCommand(world, arrival.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' }));
    runUntil(world, () => arrival.x === 412 && arrival.y < 280); // in the taxilane, going north

    const departure = spawnParked(world, 'SLT37', 'STAND_A9', 'DEP_14R_E', 0);
    const stand = { x: departure.x, y: departure.y };
    ok(giveCommand(world, departure.ac.id, { type: 'pushBack' }));
    tick(world);
    expect(departure.waitingFor).toBe('LKS214');
    expect({ x: departure.x, y: departure.y }).toEqual(stand);

    // the crew only pushes once the arrival has gone up to the A9 taxilane spot (y = 212)
    runUntil(world, () => departure.x !== stand.x);
    expect(arrival.y).toBeLessThanOrEqual(212);
    runUntil(world, () => departure.ac.phase === 'holdingShort');
    expect(conflictsIn(world)).toEqual([]);
  });

  it('an arrival waits before the taxilane while a departure comes out of it', () => {
    const world = createWorld();
    const arrival = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, arrival.ac.id, { type: 'land' }));
    runUntil(world, () => arrival.ac.phase === 'vacated');
    ok(giveCommand(world, arrival.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' }));
    runUntil(world, () => arrival.x < 540); // on taxiway D, not yet at the taxilane

    const departure = spawnParked(world, 'SLT37', 'STAND_A13', 'DEP_14R_E', 0);
    ok(giveCommand(world, departure.ac.id, { type: 'pushBack' }));
    let waited = false;
    runUntil(world, () => {
      if (arrival.waitingFor === 'SLT37') waited = true;
      return arrival.ac.phase === 'atGate';
    });
    expect(waited).toBe(true);
    expect(conflictsIn(world)).toEqual([]);
  });

  it('departures queue behind each other instead of bumping into each other', () => {
    const world = createWorld();
    const first = spawnParked(world, 'SLT37', 'STAND_A3', 'DEP_14R_E', 0);
    const second = spawnParked(world, 'TRX88', 'STAND_A5', 'DEP_14R_NE', 0);
    ok(giveCommand(world, first.ac.id, { type: 'pushBack' }));
    ok(giveCommand(world, second.ac.id, { type: 'pushBack' }));
    tick(world);
    expect(second.waitingFor).toBe('SLT37'); // its crew waits: SLT37 will pass behind it

    runUntil(world, () => first.ac.phase === 'holdingShort' && second.waitingFor === 'SLT37');
    expect(second.ac.phase).toBe('taxiOut'); // stopped in the queue behind the first
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThanOrEqual(10);
    expect(conflictsIn(world)).toEqual([]);
  });
});

describe('air', () => {
  it('reports a loss of separation once, with a TCAS call, and marks both aircraft', () => {
    const world = createWorld();
    const a = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    for (let i = 0; i < 5; i++) tick(world); // 0.5 s = 20 px ahead
    const b = spawnArrival(world, 'SLT37', 'ARR_14R_W');
    for (let i = 0; i < 20; i++) tick(world);

    expect(events(world, 'separationLost')).toHaveLength(1);
    expect(world.radio.some((c) => c.text.endsWith('TCAS RA.'))).toBe(true);
    expect(planesInConflict(world)).toEqual(new Set([a.ac.id, b.ac.id]));
  });

  it('does not count aircraft circling a hold (they are stacked at different heights)', () => {
    const world = createWorld();
    const a = spawnArrival(world, 'LKS214', 'ARR_14R_NW', 600);
    runUntil(world, () => a.orbit !== null);
    const b = spawnArrival(world, 'SLT37', 'ARR_14R_NW', 600);
    runUntil(world, () => b.orbit !== null);
    for (let i = 0; i < 200; i++) tick(world); // 20 s circling together
    expect(events(world, 'separationLost')).toEqual([]);
  });
});
