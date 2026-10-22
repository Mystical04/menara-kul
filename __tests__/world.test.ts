import { TICK_SECONDS, TURNAROUND_SECONDS } from '../src/sim/constants';
import { getNode } from '../src/sim/klia';
import {
  type Plane,
  type World,
  createWorld,
  giveCommand,
  spawnArrival,
  spawnParked,
  tick,
} from '../src/sim/world';

/** Runs the world tick by tick until `done()` is true. Fails the test if it takes longer than `maxSeconds`. */
function runUntil(world: World, done: () => boolean, maxSeconds = 300) {
  const start = world.time;
  while (!done()) {
    if (world.time - start > maxSeconds) throw new Error(`Timed out after ${maxSeconds}s`);
    tick(world);
  }
}
const phaseOf = (world: World, plane: Plane) =>
  world.planes.get(plane.ac.id)?.ac.phase ?? 'removed';
const eventsOf = (world: World, plane: Plane) =>
  world.log.filter((e) => e.planeId === plane.ac.id).map((e) => e.type);
const ok = (result: { ok: boolean }) => expect(result).toEqual({ ok: true });

describe('world', () => {
  it('lands a cleared arrival, vacates at C7 and taxis it to gate A3', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));

    runUntil(world, () => phaseOf(world, plane) === 'vacated');
    expect(eventsOf(world, plane)).toEqual(['touchdown', 'vacatedRunway']);

    ok(giveCommand(world, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' }));
    runUntil(world, () => phaseOf(world, plane) === 'atGate');
    const stand = getNode('STAND_A3');
    expect([plane.x, plane.y]).toEqual([stand.x, stand.y]);
    expect(plane.ac.turnaroundLeft).toBe(TURNAROUND_SECONDS);
  });

  it('puts an arrival into the hold if it reaches the final fix without a landing clearance', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'SLT37', 'ARR_14R_W');
    runUntil(world, () => plane.orbit !== null);
    expect(phaseOf(world, plane)).toBe('holding');
    expect(eventsOf(world, plane)).toContain('autoHold');
  });

  it('flies a held aircraft back over the final fix when cleared to land', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'SLT37', 'ARR_14R_NW');
    ok(giveCommand(world, plane.ac.id, { type: 'hold' }));
    runUntil(world, () => plane.orbit !== null);
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));
    expect(plane.path[0]).toEqual({ x: 300, y: 320 }); // FAF_14R first, then the runway
    runUntil(world, () => phaseOf(world, plane) === 'landing');
  });

  it('diverts a holding aircraft when its fuel runs out, and removes it', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'RMB602', 'ARR_14R_SW', 5); // only 5 s of fuel
    ok(giveCommand(world, plane.ac.id, { type: 'hold' }));
    runUntil(world, () => phaseOf(world, plane) === 'removed', 10);
    expect(eventsOf(world, plane)).toEqual(['fuelOut']);
  });

  it('flies the missed approach after a go-around and then holds at HOLD_N', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'TRX88', 'ARR_14R_SW'); // its normal hold is HOLD_S
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));
    ok(giveCommand(world, plane.ac.id, { type: 'goAround' }));
    runUntil(world, () => plane.orbit !== null);
    expect(plane.holdAt).toBe('HOLD_N');
    expect(eventsOf(world, plane)).toEqual(['goAround', 'missedApproachDone']);
  });

  it('keeps flying along the runway line after a go-around before turning', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'TRX88', 'ARR_14R_SW');
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));
    ok(giveCommand(world, plane.ac.id, { type: 'goAround' }));
    const untilTurn = plane.path.slice(
      0,
      plane.path.findIndex((p) => p.x === 1000 && p.y === 320) + 1,
    );
    expect(untilTurn.length).toBeGreaterThan(1);
    for (const p of untilTurn.slice(1)) expect(p.y).toBe(320); // runway centreline
  });

  it('refuses a gate that is already taken', () => {
    const world = createWorld();
    spawnParked(world, 'LKS100', 'STAND_A3', 'DEP_14R_E');
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));
    runUntil(world, () => phaseOf(world, plane) === 'vacated');
    expect(giveCommand(world, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' })).toEqual({
      ok: false,
      reason: 'A3 is occupied by LKS100',
    });
  });

  it('stops a taxiing aircraft on Hold position and moves it again on Continue', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));
    runUntil(world, () => phaseOf(world, plane) === 'vacated');
    ok(giveCommand(world, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A9' }));
    for (let i = 0; i < 20; i++) tick(world);
    ok(giveCommand(world, plane.ac.id, { type: 'holdPosition' }));
    const where = [plane.x, plane.y];
    for (let i = 0; i < 50; i++) tick(world);
    expect([plane.x, plane.y]).toEqual(where);
    ok(giveCommand(world, plane.ac.id, { type: 'continueTaxi' }));
    runUntil(world, () => phaseOf(world, plane) === 'atGate');
  });

  it('runs a departure: turnaround, push-back, taxi, line-up, take-off, gone', () => {
    const world = createWorld();
    const plane = spawnParked(world, 'SLT37', 'STAND_A7', 'DEP_14R_NE', 3);
    expect(giveCommand(world, plane.ac.id, { type: 'pushBack' })).toEqual({
      ok: false,
      reason: 'Turnaround not finished',
    });
    runUntil(world, () => plane.ac.turnaroundLeft === 0, 5);

    ok(giveCommand(world, plane.ac.id, { type: 'pushBack' }));
    runUntil(world, () => phaseOf(world, plane) === 'holdingShort');
    expect(plane.node).toBe('HP_C1');

    ok(giveCommand(world, plane.ac.id, { type: 'lineUp' }));
    for (let i = 0; i < 30; i++) tick(world);
    ok(giveCommand(world, plane.ac.id, { type: 'clearedForTakeoff' }));
    runUntil(world, () => phaseOf(world, plane) === 'removed');
    expect(eventsOf(world, plane)).toEqual([
      'pushbackDone',
      'reachedHoldingPoint',
      'airborne',
      'leftMap',
    ]);
  });

  it('remembers the previous position each tick (for smooth drawing)', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    tick(world);
    const before = plane.x;
    tick(world);
    expect(plane.prevX).toBe(before);
    expect(plane.x).toBeGreaterThan(plane.prevX);
  });

  it('moves at a fixed step: 10 ticks make one second', () => {
    const world = createWorld();
    for (let i = 0; i < 10; i++) tick(world);
    expect(world.time).toBeCloseTo(10 * TICK_SECONDS);
  });
});
