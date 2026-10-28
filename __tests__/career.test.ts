import { createSimulatedPlayer, runAutopilot } from '../src/sim/autopilot';
import {
  CAREER,
  NEW_CAREER,
  careerShift,
  isOpen,
  recordShift,
  reputationFor,
  totalStars,
} from '../src/sim/career';
import { FIRST_SHIFT } from '../src/sim/schedule';
import { type ShiftScore, scoreShift } from '../src/sim/score';
import { createShift } from '../src/sim/shift';
import { tick } from '../src/sim/world';

/** A made-up result, enough for the career rules. */
const result = (points: number, stars: 0 | 1 | 2 | 3, collision = false) =>
  ({ points, stars, collision }) as ShiftScore;

describe('career', () => {
  it('starts from the first shift, built on the balance file', () => {
    expect(CAREER[0].config).toEqual(FIRST_SHIFT);
    expect(careerShift('evening-peak').config.arrivals).toBe(13);
    expect(careerShift('no-such-shift')).toBe(CAREER[0]); // a bad link falls back safely
  });

  it('earns score ÷ 10 plus 50 per star, and nothing after a collision', () => {
    expect(reputationFor(result(2345, 3))).toBe(234 + 150);
    expect(reputationFor(result(-200, 0))).toBe(0); // never negative
    expect(reputationFor(result(900, 0, true))).toBe(0);
  });

  it('opens each shift once the one before it has a star', () => {
    let progress = NEW_CAREER;
    expect(isOpen(progress, 0)).toBe(true);
    expect(isOpen(progress, 1)).toBe(false);

    const failed = recordShift(progress, CAREER[0].id, result(300, 0));
    expect(failed.opened).toBeNull();
    progress = failed.progress;
    expect(isOpen(progress, 1)).toBe(false);

    const passed = recordShift(progress, CAREER[0].id, result(2000, 2));
    expect(passed.opened).toBe(CAREER[1]);
    expect(passed.newBest).toBe(true);
    expect(isOpen(passed.progress, 1)).toBe(true);
  });

  it('keeps your best stars per shift but pays RP every time', () => {
    let progress = recordShift(NEW_CAREER, CAREER[0].id, result(3000, 3)).progress;
    const replay = recordShift(progress, CAREER[0].id, result(1000, 1));
    progress = replay.progress;

    expect(replay.newBest).toBe(false);
    expect(progress.results[CAREER[0].id]).toEqual({ stars: 3, bestPoints: 3000, played: 2 });
    expect(totalStars(progress)).toBe(3); // still 3: stars count once per shift
    expect(progress.reputation).toBe(300 + 150 + (100 + 50));
  });

  it.each(CAREER.map((s) => [s.name, s] as const))(
    '%s can be played perfectly (the autopilot earns three stars)',
    (_name, entry) => {
      const shift = createShift(entry.config);
      while (!shift.isOver()) {
        tick(shift.world);
        shift.step();
        runAutopilot(shift.world);
      }
      expect(scoreShift(shift.world, shift.schedule).stars).toBe(3);
    },
  );

  it('gets harder towards the end, but a beginner can open every shift but the last', () => {
    const play = (config: (typeof CAREER)[number]['config'], reaction: number) => {
      const shift = createShift(config);
      const player = createSimulatedPlayer({ reaction, busy: reaction / 2 });
      while (!shift.isOver()) {
        tick(shift.world);
        shift.step();
        player(shift.world);
      }
      return scoreShift(shift.world, shift.schedule);
    };
    const average = CAREER.map((s) => play(s.config, 6));
    const beginner = CAREER.map((s) => play(s.config, 10));

    const share = (s: ShiftScore) => s.points / s.best;
    expect(share(average[0])).toBeGreaterThan(share(average[CAREER.length - 1]));
    expect(beginner.slice(0, -1).every((s) => s.stars >= 1)).toBe(true);
  });
});
