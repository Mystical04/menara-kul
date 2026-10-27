import { LATE_DELAY, ON_TIME_DELAY } from '../src/sim/score';
import { createWorld, giveCommand, spawnArrival, spawnParked, tick } from '../src/sim/world';
import { delayBadge, formatClock, stripBoard, stripStatus } from '../src/ui/strips';

describe('strip board', () => {
  it('puts each aircraft in its bay, the ones that need you on top', () => {
    const world = createWorld();
    const parked = spawnParked(world, 'TRX88', 'STAND_A5', 'DEP_14R_E', 60); // turning around
    const ready = spawnParked(world, 'SLT37', 'STAND_A9', 'DEP_14R_E', 0); // wants to push
    const arrival = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    giveCommand(world, arrival.ac.id, { type: 'land' });
    tick(world);

    expect(
      stripBoard(world).map(({ bay, planes }) => [bay, planes.map((p) => p.ac.callsign)]),
    ).toEqual([
      ['ARRIVALS', ['LKS214']],
      ['GROUND', ['SLT37', 'TRX88']], // SLT37 needs a push clearance, so it goes first
      ['DEPARTURES', []],
    ]);
    expect(stripStatus(parked)).toEqual({ text: 'TURN 60s', level: 'normal' });
    expect(stripStatus(ready)).toEqual({ text: 'A9', level: 'normal' });
  });

  it('shows fuel while airborne, red when it gets low', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W', 25);
    expect(stripStatus(plane)).toEqual({ text: 'FUEL 25s', level: 'bad' });
  });

  it('shows the delay once it matters: amber once it cannot be on time, red when late', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    plane.delay = 5;
    expect(delayBadge(plane)).toBeNull();
    plane.delay = ON_TIME_DELAY + 5;
    expect(delayBadge(plane)).toEqual({ text: `+${ON_TIME_DELAY + 5}s`, level: 'warn' });
    plane.delay = LATE_DELAY + 5;
    expect(delayBadge(plane)).toEqual({ text: `+${LATE_DELAY + 5}s`, level: 'bad' });
  });

  it('formats the shift clock', () => {
    expect(formatClock(600)).toBe('10:00');
    expect(formatClock(412.3)).toBe('06:53');
    expect(formatClock(-3)).toBe('00:00');
  });
});
