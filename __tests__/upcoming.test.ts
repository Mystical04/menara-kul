import { createShift } from '../src/sim/shift';
import { clockText, upcomingFlights } from '../src/sim/upcoming';
import { tick } from '../src/sim/world';

describe('upcomingFlights', () => {
  it('lists every scheduled flight that has not happened yet, soonest first', () => {
    const shift = createShift();
    const list = upcomingFlights(shift);
    expect(list.length).toBe(shift.schedule.filter((f) => f.at > 0).length);
    for (let i = 1; i < list.length; i++) expect(list[i].in).toBeGreaterThanOrEqual(list[i - 1].in);
  });

  it('describes arrivals by entry direction and departures by gate', () => {
    const list = upcomingFlights(createShift());
    for (const f of list.filter((f) => f.kind === 'arrival')) {
      expect(['W', 'NW', 'SW']).toContain(f.where);
      expect(f.planeId).toBeNull(); // not on the map yet
    }
    for (const f of list.filter((f) => f.kind === 'departure')) {
      expect(f.where).toMatch(/^A\d+$/);
      expect(f.planeId).not.toBeNull(); // already parked, so it can be selected
    }
  });

  it('drops a flight once its moment has passed', () => {
    const shift = createShift();
    const first = upcomingFlights(shift)[0];
    while (shift.world.time < shift.schedule.find((f) => f.callsign === first.callsign)!.at) {
      tick(shift.world);
      shift.step();
    }
    expect(upcomingFlights(shift).map((f) => f.callsign)).not.toContain(first.callsign);
  });
});

describe('clockText', () => {
  it('formats seconds as m:ss, rounding up and never below zero', () => {
    expect(clockText(75)).toBe('1:15');
    expect(clockText(9.2)).toBe('0:10');
    expect(clockText(600)).toBe('10:00');
    expect(clockText(-3)).toBe('0:00');
  });
});
