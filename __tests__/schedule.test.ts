import { createRandom, pickWeighted } from '../src/sim/random';
import { FIRST_SHIFT, type ShiftConfig, makeSchedule, spread } from '../src/sim/schedule';

describe('random', () => {
  it('gives the same numbers for the same seed', () => {
    const a = createRandom(42);
    const b = createRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(createRandom(43)()).not.toBe(createRandom(42)());
  });

  it('picks heavier items more often', () => {
    const rng = createRandom(7);
    const items = [
      { id: 'heavy', weight: 4 },
      { id: 'light', weight: 1 },
    ];
    let heavy = 0;
    for (let i = 0; i < 1000; i++) if (pickWeighted(rng, items).id === 'heavy') heavy++;
    expect(heavy).toBeGreaterThan(700); // expected about 800
  });
});

describe('spread', () => {
  it('keeps times in range, in order and at least minGap apart', () => {
    const times = spread(createRandom(1), 10, 5, 420, 30);
    expect(times).toHaveLength(10);
    expect(times[0]).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < times.length; i++)
      expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(30);
  });
});

describe('makeSchedule', () => {
  it('is the same every time for the same seed', () => {
    expect(makeSchedule(FIRST_SHIFT)).toEqual(makeSchedule(FIRST_SHIFT));
    expect(makeSchedule({ ...FIRST_SHIFT, seed: 2 })).not.toEqual(makeSchedule(FIRST_SHIFT));
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('seed %i: a valid shift', (seed) => {
    const config: ShiftConfig = { ...FIRST_SHIFT, seed };
    const flights = makeSchedule(config);
    const arrivals = flights.filter((f) => f.kind === 'arrival');
    const departures = flights.filter((f) => f.kind === 'departure');

    expect(arrivals).toHaveLength(config.arrivals);
    expect(departures).toHaveLength(config.departures);
    // sorted by time
    expect(flights.map((f) => f.at)).toEqual([...flights.map((f) => f.at)].sort((a, b) => a - b));
    // callsigns: unique, a known airline code and a 3-4 digit number
    expect(new Set(flights.map((f) => f.callsign)).size).toBe(flights.length);
    for (const f of flights) expect(f.callsign).toMatch(/^(LKS|SLT|RMB|TRX)\d{3,4}$/);
    // no two parked departures share a stand
    expect(new Set(departures.map((f) => f.gate)).size).toBe(departures.length);
    // every arrival appears in its window, leaving time to land before the shift ends
    for (const f of arrivals) {
      expect(f.at).toBeGreaterThanOrEqual(config.firstArrival);
      expect(f.at).toBeLessThanOrEqual(config.lastArrival);
    }
  });

  it('refuses more parked departures than stands', () => {
    expect(() => makeSchedule({ ...FIRST_SHIFT, departures: 99 })).toThrow('stands');
  });
});
