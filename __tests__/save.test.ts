import { CAREER, NEW_CAREER, recordShift } from '../src/sim/career';
import { DEFAULT_SETTINGS, readCareer, readSettings } from '../src/sim/save';
import type { ShiftScore } from '../src/sim/score';
import { buyUpgrade } from '../src/sim/upgrades';

const [first, second] = CAREER;
const score = (points: number, stars: number) => ({ points, stars }) as ShiftScore;

describe('reading a saved career', () => {
  it('gives back exactly what was saved', () => {
    let progress = recordShift(NEW_CAREER, first.id, score(1200, 3)).progress;
    progress = recordShift(progress, second.id, score(400, 1)).progress;
    const bought = buyUpgrade(progress, 'rapid_exit');
    if (!bought.ok) throw new Error(bought.reason);
    // what the phone stores is JSON
    const saved = JSON.parse(JSON.stringify(bought.progress));
    expect(readCareer(saved)).toEqual(bought.progress);
  });

  it('no save, or something that is not a career, is a new career', () => {
    for (const saved of [undefined, null, 42, 'career', [1, 2], {}])
      expect(readCareer(saved)).toEqual(NEW_CAREER);
  });

  it('drops shifts and upgrades the game no longer has', () => {
    const career = readCareer({
      reputation: 300,
      results: {
        [first.id]: { stars: 2, bestPoints: 900, played: 4 },
        'old-shift': { stars: 3, bestPoints: 1500, played: 1 },
      },
      owned: ['rapid_exit', 'old_upgrade', 'rapid_exit', 7],
    });
    expect(Object.keys(career.results)).toEqual([first.id]);
    expect(career.owned).toEqual(['rapid_exit']);
  });

  it('keeps numbers in range', () => {
    const career = readCareer({
      reputation: -50.5,
      results: {
        [first.id]: { stars: 9, bestPoints: 812.7, played: 'lots' },
        [second.id]: 'played',
      },
    });
    expect(career).toEqual({
      reputation: 0,
      results: { [first.id]: { stars: 3, bestPoints: 812, played: 0 } },
      owned: [],
    });
  });
});

describe('reading saved settings', () => {
  it('keeps a valid choice and fills in anything missing', () => {
    expect(readSettings({ radioVoice: false })).toEqual({ radioVoice: false });
    expect(readSettings({ radioVoice: 'no' })).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });
});
