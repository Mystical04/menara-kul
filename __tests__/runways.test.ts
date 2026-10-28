import { createSimulatedPlayer, runAutopilot } from '../src/sim/autopilot';
import { CAREER } from '../src/sim/career';
import { getNode } from '../src/sim/klia';
import { CALM, headwind, runwayEnd, runwayForWind, spokenWind, windText } from '../src/sim/runways';
import { FIRST_SHIFT, makeSchedule } from '../src/sim/schedule';
import { scoreShift } from '../src/sim/score';
import { createShift } from '../src/sim/shift';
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
    if (world.time - start > maxSeconds) throw new Error(`Timed out after ${maxSeconds}s`);
    tick(world);
  }
}
const phaseOf = (world: World, plane: Plane) =>
  world.planes.get(plane.ac.id)?.ac.phase ?? 'removed';
const ok = (result: { ok: boolean }) => expect(result).toEqual({ ok: true });
const NORTH_WEST = { from: 320, knots: 10 };

describe('the wind picks the runway', () => {
  it('lands into the wind', () => {
    expect(runwayForWind({ from: 130, knots: 6 }).name).toBe('14R');
    expect(runwayForWind(NORTH_WEST).name).toBe('32L');
    // anywhere in the half facing 320 degrees: 230..050 (the other way round the compass)
    expect(runwayForWind({ from: 240, knots: 8 }).name).toBe('32L');
    expect(runwayForWind({ from: 40, knots: 8 }).name).toBe('32L');
    expect(runwayForWind({ from: 60, knots: 8 }).name).toBe('14R');
  });

  it('keeps 14R when the wind is calm', () => {
    expect(runwayForWind(CALM).name).toBe('14R');
  });

  it('works out the headwind (negative = tailwind)', () => {
    expect(headwind(runwayEnd('32L'), NORTH_WEST)).toBeCloseTo(10);
    expect(headwind(runwayEnd('14R'), NORTH_WEST)).toBeCloseTo(-10);
    expect(headwind(runwayEnd('14R'), { from: 50, knots: 10 })).toBeCloseTo(0); // straight across
  });

  it('writes the wind like a weather report', () => {
    expect(windText({ from: 50, knots: 7.4 })).toBe('050° 7KT');
    expect(windText(CALM)).toBe('CALM');
    expect(spokenWind(NORTH_WEST)).toBe('wind 320 degrees 10 knots');
    expect(spokenWind(CALM)).toBe('wind calm');
  });
});

describe('a shift on 32L', () => {
  it('only uses routes for the runway end in use', () => {
    const schedule = makeSchedule({ ...FIRST_SHIFT, wind: NORTH_WEST });
    for (const f of schedule) {
      if (f.kind === 'arrival') expect(f.arrival).toMatch(/^ARR_32L_/);
      expect(f.departure).toMatch(/^DEP_32L_/);
    }
  });

  it('on 14R the timetable is the same as before the wind came in', () => {
    const before = makeSchedule(FIRST_SHIFT, runwayEnd('14R'));
    expect(makeSchedule({ ...FIRST_SHIFT, wind: CALM })).toEqual(before);
  });

  it('lands from the east, rolls west and vacates at C7', () => {
    const world = createWorld(undefined, NORTH_WEST);
    expect(world.runway.name).toBe('32L');
    const plane = spawnArrival(world, 'LKS214', 'ARR_32L_E');
    ok(giveCommand(world, plane.ac.id, { type: 'land' }));
    expect(world.radio.at(-2)!.text).toContain('runway 32 Left, wind 320 degrees 10 knots');

    runUntil(world, () => phaseOf(world, plane) === 'landing');
    expect(plane.x).toBe(getNode('RWY_14R_32L@900').x); // touched down on the 32L end
    runUntil(world, () => phaseOf(world, plane) === 'vacated');
    expect(plane.node).toBe('N_86_37'); // off the runway via C7, onto taxiway C
    expect(world.radio.at(-1)!.text).toContain('vacated via C7');

    ok(giveCommand(world, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' }));
    runUntil(world, () => phaseOf(world, plane) === 'atGate');
  });

  it('taxis departures to C11, takes off to the west and leaves by a west exit', () => {
    const world = createWorld(undefined, NORTH_WEST);
    const plane = spawnParked(world, 'SLT37', 'STAND_A7', 'DEP_32L_W', 0);
    ok(giveCommand(world, plane.ac.id, { type: 'pushBack' }));
    runUntil(world, () => phaseOf(world, plane) === 'holdingShort');
    expect(plane.node).toBe('HP_C11');
    expect(world.radio.at(-1)!.text).toContain('holding point C11, ready for departure');

    ok(giveCommand(world, plane.ac.id, { type: 'lineUp' }));
    runUntil(world, () => plane.next >= plane.path.length);
    ok(giveCommand(world, plane.ac.id, { type: 'clearedForTakeoff' }));
    runUntil(world, () => phaseOf(world, plane) === 'climbOut');
    expect(plane.x).toBeLessThan(getNode('RWY_14R_32L@900').x); // rolled west
    runUntil(world, () => phaseOf(world, plane) === 'removed');
    expect(plane.x).toBe(0); // EXIT_W, on the west edge
  });

  it('can be played perfectly', () => {
    const shift = createShift({ ...FIRST_SHIFT, wind: NORTH_WEST });
    while (!shift.isOver()) {
      tick(shift.world);
      shift.step();
      runAutopilot(shift.world);
    }
    expect(scoreShift(shift.world, shift.schedule).stars).toBe(3);
  });

  it.each([3, 6, 10])(
    'departures give way to aircraft turning off the runway (player reacting in %i s)',
    (reaction) => {
      // on 32L, departures taxi along C past the exit the landing aircraft turn off at
      const peak = CAREER[CAREER.length - 1];
      expect(runwayForWind(peak.config.wind).name).toBe('32L');
      const shift = createShift(peak.config);
      const play = createSimulatedPlayer({ reaction, busy: reaction / 2 });
      while (!shift.isOver()) {
        tick(shift.world);
        shift.step();
        play(shift.world);
      }
      expect(shift.world.collision).toBeNull();
    },
  );
});
