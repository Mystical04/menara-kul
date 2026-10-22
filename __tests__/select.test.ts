import { getNode } from '../src/sim/klia';
import { freeGates, planeAt, standAt } from '../src/sim/select';
import { createWorld, spawnArrival, spawnParked } from '../src/sim/world';

describe('selecting things on the map', () => {
  it('finds the plane under a tap, and nothing when the tap is too far away', () => {
    const world = createWorld();
    const parked = spawnParked(world, 'SLT37', 'STAND_A9', 'DEP_14R_E');
    expect(planeAt(world, parked.x + 5, parked.y - 5, 16)).toBe(parked);
    expect(planeAt(world, parked.x + 40, parked.y, 16)).toBeNull();
  });

  it('picks the closest plane when two are near the tap', () => {
    const world = createWorld();
    const a5 = spawnParked(world, 'A', 'STAND_A5', 'DEP_14R_E');
    const a7 = spawnParked(world, 'B', 'STAND_A7', 'DEP_14R_E');
    expect(planeAt(world, a7.x, a7.y - 4, 30)).toBe(a7);
    expect(planeAt(world, a5.x, a5.y + 4, 30)).toBe(a5);
  });

  it('lists only free MVP gates and holding spots', () => {
    const world = createWorld();
    spawnParked(world, 'SLT37', 'STAND_A9', 'DEP_14R_E');
    spawnArrival(world, 'LKS214', 'ARR_14R_W'); // in the air: no gate yet
    const ids = freeGates(world).map((n) => n.id);
    expect(ids).toEqual([
      'STAND_A3',
      'STAND_A5',
      'STAND_A7',
      'STAND_A11',
      'STAND_A13',
      'STAND_HOLD1',
      'STAND_HOLD2',
    ]);
    expect(ids).not.toContain('STAND_A2'); // locked (gates_ets)
  });

  it('finds the gate under a tap among the candidates', () => {
    const world = createWorld();
    const a3 = getNode('STAND_A3');
    expect(standAt(freeGates(world), a3.x + 3, a3.y + 6, 16)?.id).toBe('STAND_A3');
    expect(standAt(freeGates(world), a3.x + 200, a3.y, 16)).toBeNull();
  });
});
