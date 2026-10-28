import { BASE_AIRPORT } from '../src/sim/airport';
import { createSimulatedPlayer } from '../src/sim/autopilot';
import { CAREER, type CareerProgress, NEW_CAREER } from '../src/sim/career';
import { scoreShift } from '../src/sim/score';
import { freeGates } from '../src/sim/select';
import { createShift } from '../src/sim/shift';
import { UPGRADES, airportWith, buyUpgrade, canBuy } from '../src/sim/upgrades';
import {
  type Plane,
  type World,
  createWorld,
  giveCommand,
  spawnArrival,
  tick,
} from '../src/sim/world';

function runUntil(world: World, done: () => boolean, maxSeconds = 300) {
  const start = world.time;
  while (!done()) {
    if (world.time - start > maxSeconds) throw new Error(`Timed out after ${maxSeconds}s`);
    tick(world);
  }
}
const upgrade = (id: string) => UPGRADES.find((u) => u.id === id)!;
/** A career with this much RP and these stars (put on the first shift, which is enough here). */
const career = (reputation: number, stars: number, owned: string[] = []): CareerProgress => ({
  ...NEW_CAREER,
  reputation,
  owned,
  results: { [CAREER[0].id]: { stars, bestPoints: 0, played: 1 } },
});

/** Lands an arrival and returns it, vacated, waiting for a taxi clearance. */
function landedArrival(world: World): Plane {
  const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
  giveCommand(world, plane.ac.id, { type: 'land' });
  runUntil(world, () => plane.ac.phase === 'vacated');
  return plane;
}

describe('what upgrades do', () => {
  it('a new career has the plain airport', () => {
    expect(airportWith([])).toEqual(BASE_AIRPORT);
  });

  it('adds up the effects of everything owned', () => {
    const airport = airportWith(['faster_crew', 'rapid_exit', 'gates_ets']);
    expect(airport.turnaroundSeconds).toBeCloseTo(BASE_AIRPORT.turnaroundSeconds * 0.8);
    expect(airport.landingExitSpeed).toBe(BASE_AIRPORT.landingExitSpeed * 2);
    expect([...airport.unlocked]).toEqual(['gates_ets']);
    expect(airport.extraArrivals).toBe(1);
  });

  it('+4 gates opens stands A2-A8, and taxi routes to them', () => {
    const closed = createWorld();
    expect(freeGates(closed).map((g) => g.id)).not.toContain('STAND_A2');
    expect(
      giveCommand(closed, landedArrival(closed).ac.id, { type: 'taxiToGate', gate: 'STAND_A2' }),
    ).toEqual({ ok: false, reason: 'No taxi route to that gate' });

    const open = createWorld(airportWith(['gates_ets', 'faster_crew']));
    expect(freeGates(open).map((g) => g.id)).toContain('STAND_A2');
    const plane = landedArrival(open);
    expect(giveCommand(open, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A2' })).toEqual({
      ok: true,
    });
    runUntil(open, () => plane.ac.phase === 'atGate');
    expect(plane.ac.turnaroundLeft).toBeCloseTo(48); // the faster crew: 60 s x 0.8
  });

  it('the rapid exit clears the runway sooner', () => {
    const rollTime = (owned: string[]) => {
      const world = createWorld(airportWith(owned));
      landedArrival(world);
      const at = (type: string) => world.log.find((e) => e.type === type)!.time;
      return at('vacatedRunway') - at('touchdown');
    };
    expect(rollTime(['rapid_exit'])).toBeLessThan(rollTime([]) * 0.8);
  });

  it('a bigger airport brings more traffic', () => {
    const shift = createShift(CAREER[0].config, airportWith(['gates_ets']));
    expect(shift.config.arrivals).toBe(CAREER[0].config.arrivals + 1);
    expect(shift.schedule.filter((f) => f.kind === 'arrival')).toHaveLength(
      CAREER[0].config.arrivals + 1,
    );
  });

  it('the rapid exit helps an average player through the evening peak', () => {
    const share = (owned: string[]) => {
      const entry = CAREER[CAREER.length - 1];
      const shift = createShift(entry.config, airportWith(owned));
      const play = createSimulatedPlayer({ reaction: 6, busy: 3 });
      while (!shift.isOver()) {
        tick(shift.world);
        shift.step();
        play(shift.world);
      }
      const score = scoreShift(shift.world, shift.schedule);
      return score.points / score.best;
    };
    expect(share(['rapid_exit'])).toBeGreaterThan(share([]));
  });
});

describe('buying', () => {
  it('needs enough RP and enough stars', () => {
    const gates = upgrade('gates_ets'); // 300 RP and 4 stars
    expect(canBuy(career(100, 4), gates)).toEqual({ ok: false, reason: 'NEED 200 MORE RP' });
    expect(canBuy(career(500, 3), gates)).toEqual({ ok: false, reason: 'NEED 1 MORE ★' });
    expect(canBuy(career(500, 4), gates)).toEqual({ ok: true });
    expect(canBuy(career(500, 4, ['gates_ets']), gates)).toEqual({ ok: false, reason: 'OWNED' });
  });

  it('spends the RP and keeps the upgrade, without changing the old progress', () => {
    const before = career(450, 0);
    const result = buyUpgrade(before, 'faster_crew');
    expect(result.ok && result.progress).toMatchObject({ reputation: 250, owned: ['faster_crew'] });
    expect(before).toMatchObject({ reputation: 450, owned: [] });
    expect(buyUpgrade(before, 'nothing')).toEqual({ ok: false, reason: 'No such upgrade' });
  });
});
