import { runAutopilot } from '../src/sim/autopilot';
import type { ScheduledFlight } from '../src/sim/schedule';
import { LATE_DELAY, POINTS, scoreShift } from '../src/sim/score';
import { createShift } from '../src/sim/shift';
import { type World, createWorld, giveCommand, spawnArrival, tick } from '../src/sim/world';

function runUntil(world: World, done: () => boolean, maxSeconds = 300) {
  const start = world.time;
  while (!done()) {
    if (world.time - start > maxSeconds) throw new Error(`Timed out after ${maxSeconds}s`);
    tick(world);
  }
}
const ONE_ARRIVAL: ScheduledFlight[] = [
  { kind: 'arrival', callsign: 'LKS214', at: 0, arrival: 'ARR_14R_W', departure: 'DEP_14R_E' },
];
const lineOf = (world: World, label: string) =>
  scoreShift(world, ONE_ARRIVAL).lines.find((l) => l.label === label)!;

/** Lands LKS214 and taxis it to A3; `holdFor` = seconds in the hold first (0 = cleared at once). */
function arrivalToGate(holdFor: number): World {
  const world = createWorld();
  const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W', 600);
  if (holdFor > 0) {
    giveCommand(world, plane.ac.id, { type: 'hold' });
    runUntil(world, () => world.time >= holdFor);
  }
  giveCommand(world, plane.ac.id, { type: 'land' });
  runUntil(world, () => plane.ac.phase === 'vacated');
  giveCommand(world, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' });
  runUntil(world, () => plane.ac.phase === 'atGate');
  return world;
}

describe('scoreShift', () => {
  it('a quick landing and taxi-in scores a landing and an on-time leg', () => {
    const world = arrivalToGate(0);
    const atGate = world.log.find((e) => e.type === 'arrivedAtGate')!;
    expect(atGate.delay).toBeLessThanOrEqual(5);
    expect(lineOf(world, 'Landings')).toEqual({ label: 'Landings', count: 1, points: 100 });
    expect(lineOf(world, 'On time').count).toBe(1);
    expect(scoreShift(world, ONE_ARRIVAL).points).toBe(POINTS.landing + POINTS.onTime);
  });

  it('a long time in the hold makes the arrival late', () => {
    const world = arrivalToGate(LATE_DELAY + 10);
    expect(world.log.find((e) => e.type === 'arrivedAtGate')!.delay).toBeGreaterThan(LATE_DELAY);
    expect(lineOf(world, 'Late').count).toBe(1);
    expect(scoreShift(world, ONE_ARRIVAL).points).toBe(POINTS.landing + POINTS.late);
  });

  it('a go-around costs points', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    giveCommand(world, plane.ac.id, { type: 'land' });
    giveCommand(world, plane.ac.id, { type: 'goAround' });
    expect(lineOf(world, 'Go-arounds')).toEqual({ label: 'Go-arounds', count: 1, points: -50 });
  });

  it('the best score is every flight handled with every leg on time', () => {
    const schedule: ScheduledFlight[] = [
      ...ONE_ARRIVAL,
      { kind: 'departure', callsign: 'SLT37', at: 20, gate: 'STAND_A9', departure: 'DEP_14R_E' },
    ];
    expect(scoreShift(createWorld(), schedule).best).toBe(300 + 150);
  });

  it('a good controller (the autopilot) earns three stars; a collision earns none', () => {
    const shift = createShift();
    while (!shift.isOver()) {
      tick(shift.world);
      shift.step();
      runAutopilot(shift.world);
    }
    const score = scoreShift(shift.world, shift.schedule);
    expect(score.stars).toBe(3);
    expect(score.collision).toBe(false);

    shift.world.collision = { time: 0, planeIds: ['P1', 'P2'], x: 0, y: 0 };
    expect(scoreShift(shift.world, shift.schedule).stars).toBe(0);
  });
});
