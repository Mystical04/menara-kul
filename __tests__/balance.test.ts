/**
 * Balance check: simulated players of different speeds play the first shift. If a change to
 * data/balance.json makes the game much harder or easier, these fail and tell you which player
 * it affected. Real playtests decide the numbers; this keeps them from drifting by accident.
 */
import { type PlayerModel, createSimulatedPlayer } from '../src/sim/autopilot';
import type { Wind } from '../src/sim/runways';
import { FIRST_SHIFT } from '../src/sim/schedule';
import { type ShiftScore, scoreShift } from '../src/sim/score';
import { createShift } from '../src/sim/shift';
import { tick } from '../src/sim/world';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function playShifts(model: PlayerModel, wind: Wind = FIRST_SHIFT.wind): ShiftScore[] {
  return SEEDS.map((seed) => {
    const shift = createShift({ ...FIRST_SHIFT, seed, wind });
    const play = createSimulatedPlayer(model);
    while (!shift.isOver()) {
      tick(shift.world);
      shift.step();
      play(shift.world);
    }
    return scoreShift(shift.world, shift.schedule);
  });
}
const average = (scores: ShiftScore[], f: (s: ShiftScore) => number) =>
  scores.reduce((sum, s) => sum + f(s), 0) / scores.length;
const count = (s: ShiftScore, label: string) => s.lines.find((l) => l.label === label)!.count;

const QUICK = playShifts({ reaction: 3, busy: 1.5 });
const AVERAGE = playShifts({ reaction: 6, busy: 3 });
const BEGINNER = playShifts({ reaction: 10, busy: 5 });

describe('balance of the first shift', () => {
  it('a quick player (3 s to react) earns three stars every time', () => {
    expect(QUICK.map((s) => s.stars)).toEqual(SEEDS.map(() => 3));
  });

  it('an average player (6 s) earns close to three stars', () => {
    expect(average(AVERAGE, (s) => s.stars)).toBeGreaterThanOrEqual(2.5);
  });

  it('a beginner (10 s) earns stars, with no collisions and no diversions', () => {
    expect(average(BEGINNER, (s) => s.stars)).toBeGreaterThanOrEqual(1.5);
    expect(BEGINNER.filter((s) => s.collision)).toEqual([]);
    expect(BEGINNER.map((s) => count(s, 'Diversions'))).toEqual(SEEDS.map(() => 0));
  });

  it('playing faster never scores worse', () => {
    const share = (scores: ShiftScore[]) => average(scores, (s) => s.points / s.best);
    expect(share(QUICK)).toBeGreaterThanOrEqual(share(AVERAGE));
    expect(share(AVERAGE)).toBeGreaterThan(share(BEGINNER));
  });
});

describe('balance on runway 32L (wind from the north-west)', () => {
  const wind = { from: 320, knots: 10 };
  const quick = playShifts({ reaction: 3, busy: 1.5 }, wind);
  const beginner = playShifts({ reaction: 10, busy: 5 }, wind);

  it('plays like 14R: three stars for a quick player, stars and no accidents for a beginner', () => {
    expect(quick.map((s) => s.stars)).toEqual(SEEDS.map(() => 3));
    expect(average(beginner, (s) => s.stars)).toBeGreaterThanOrEqual(1.5);
    expect(beginner.filter((s) => s.collision)).toEqual([]);
    expect(beginner.map((s) => count(s, 'Diversions'))).toEqual(SEEDS.map(() => 0));
  });
});
