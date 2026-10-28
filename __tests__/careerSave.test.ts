import AsyncStorage from '@react-native-async-storage/async-storage';

import { CAREER, NEW_CAREER } from '../src/sim/career';
import { SAVE_VERSION } from '../src/sim/save';
import type { ShiftScore } from '../src/sim/score';
import { CAREER_SAVE, useCareer } from '../src/store/career';
import { SETTINGS_SAVE, useSettings } from '../src/store/settings';

// the real AsyncStorage needs the phone; the package ships an in-memory one for tests
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const score = (points: number, stars: number) => ({ points, stars }) as ShiftScore;
/** Lets the asynchronous save finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
/** What's stored on the "phone" right now. */
async function stored(key: string) {
  const text = await AsyncStorage.getItem(key);
  return text === null ? null : JSON.parse(text);
}
/** Puts a save on the "phone" and starts the app again: the store reads it back. */
async function restartWith(key: string, text: string) {
  await AsyncStorage.setItem(key, text);
  await useCareer.persist.rehydrate();
  await useSettings.persist.rehydrate();
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await useCareer.persist.rehydrate(); // nothing saved: a new career
  await useSettings.persist.rehydrate();
});

describe('saving the career', () => {
  it('saves after a finished shift and after a purchase', async () => {
    useCareer.getState().finishShift(CAREER[0].id, score(1500, 3));
    await settle();
    const afterShift = await stored(CAREER_SAVE);
    expect(afterShift.version).toBe(SAVE_VERSION);
    expect(afterShift.state.reputation).toBe(300); // 1500 / 10 + 3 x 50
    expect(afterShift.state.results[CAREER[0].id]).toMatchObject({ stars: 3 });

    expect(useCareer.getState().buyUpgrade('rapid_exit')).toBe(true);
    await settle();
    expect((await stored(CAREER_SAVE)).state).toEqual({
      reputation: 50,
      results: afterShift.state.results,
      owned: ['rapid_exit'],
    });
  });

  it('saves the data only, never the functions', async () => {
    useCareer.getState().finishShift(CAREER[0].id, score(500, 1));
    await settle();
    expect(Object.keys((await stored(CAREER_SAVE)).state).sort()).toEqual([
      'owned',
      'reputation',
      'results',
    ]);
  });

  it('a reset erases the saved career too', async () => {
    useCareer.getState().finishShift(CAREER[0].id, score(1500, 3));
    useCareer.getState().resetCareer();
    await settle();
    expect((await stored(CAREER_SAVE)).state).toEqual(NEW_CAREER);
  });
});

describe('loading the career when the app starts', () => {
  it('picks up where the player left off', async () => {
    const results = { [CAREER[0].id]: { stars: 2, bestPoints: 900, played: 3 } };
    await restartWith(
      CAREER_SAVE,
      JSON.stringify({
        state: { reputation: 450, results, owned: ['faster_crew'] },
        version: SAVE_VERSION,
      }),
    );
    expect(useCareer.persist.hasHydrated()).toBe(true);
    expect(useCareer.getState()).toMatchObject({
      reputation: 450,
      results,
      owned: ['faster_crew'],
    });
    // and carries on from there
    expect(useCareer.getState().buyUpgrade('rapid_exit')).toBe(true);
    expect(useCareer.getState().reputation).toBe(200);
  });

  it('a damaged save starts a new career instead of stopping the game', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await restartWith(CAREER_SAVE, '{"state":{"reputation":45');
    expect(useCareer.persist.hasHydrated()).toBe(true); // the game can start
    expect(useCareer.getState()).toMatchObject(NEW_CAREER);
    expect(await AsyncStorage.getItem(`${CAREER_SAVE}.damaged`)).toBe('{"state":{"reputation":45');
    warn.mockRestore();
  });

  it('a save from an older version is still read', async () => {
    await restartWith(
      CAREER_SAVE,
      JSON.stringify({ state: { reputation: 120, owned: ['nothing'] }, version: 0 }),
    );
    expect(useCareer.getState()).toMatchObject({ reputation: 120, results: {}, owned: [] });
    await settle();
    expect((await stored(CAREER_SAVE)).version).toBe(SAVE_VERSION); // saved again, up to date
  });
});

describe('settings', () => {
  it('are saved and read back', async () => {
    useSettings.getState().setRadioVoice(false);
    await settle();
    expect((await stored(SETTINGS_SAVE)).state).toEqual({ radioVoice: false });

    await restartWith(SETTINGS_SAVE, JSON.stringify({ state: { radioVoice: true }, version: 1 }));
    expect(useSettings.getState().radioVoice).toBe(true);
  });
});
