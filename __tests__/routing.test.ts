import { getNode, KLIA } from '../src/sim/klia';
import { findRoute } from '../src/sim/routing';

// helpers
const exitNode = (name: string) =>
  KLIA.nodes.find(
    (n) => n.runway === 'RWY_14R_32L' && n.kind === 'runway-point' && n.name === name,
  )!.id;
const taxiwayNames = (route: { edges: { name: string; kind: string }[] }) =>
  route.edges.filter((e) => e.kind === 'taxiway').map((e) => e.name);

describe('findRoute', () => {
  it('takes an arrival from exit C7 to gate A3 along taxiway D and T8', () => {
    const route = findRoute(exitNode('C7'), 'STAND_A3');
    expect(route).not.toBeNull();
    expect(route!.nodes[0]).toBe(exitNode('C7'));
    expect(route!.nodes.at(-1)).toBe('STAND_A3');
    expect(taxiwayNames(route!)).toContain('D');
    expect(taxiwayNames(route!)).toContain('T8');
  });

  it('never taxis along a runway', () => {
    const route = findRoute(exitNode('C8'), 'STAND_A13')!;
    expect(route.edges.some((e) => e.kind === 'runway')).toBe(false);
  });

  it('sends departures to holding point C1 along taxiway C', () => {
    const route = findRoute('STAND_A9', 'HP_C1')!;
    expect(taxiwayNames(route)).toContain('C');
    expect(taxiwayNames(route)).not.toContain('D');
  });

  it('obeys one-way taxiways: from C1 back to the gates it must loop round via C7 or C8', () => {
    const route = findRoute('HP_C1', 'STAND_A3')!;
    const names = taxiwayNames(route);
    expect(names.includes('C7') || names.includes('C8')).toBe(true);
    // and it never goes the wrong way down a one-way edge
    for (let i = 0; i < route.edges.length; i++) {
      const e = route.edges[i];
      if (e.oneWay) expect(e.from).toBe(route.nodes[i]);
    }
  });

  it('keeps locked areas closed until they are unlocked', () => {
    expect(findRoute(exitNode('C7'), 'STAND_A2')).toBeNull();
    expect(
      findRoute(exitNode('C7'), 'STAND_A2', { unlocked: new Set(['gates_ets']) }),
    ).not.toBeNull();
  });

  it('returns the shortest route: its length is the sum of its edges', () => {
    const route = findRoute(exitNode('C7'), 'STAND_A7')!;
    const sum = route.edges.reduce((total, e) => total + e.length, 0);
    expect(route.length).toBe(sum);
    // C8 is further down the runway, so its route to the same gate must be longer
    expect(findRoute(exitNode('C8'), 'STAND_A7')!.length).toBeGreaterThan(route.length);
  });

  it('returns an empty route when start and end are the same', () => {
    const route = findRoute('STAND_A5', 'STAND_A5')!;
    expect(route.nodes).toEqual(['STAND_A5']);
    expect(route.length).toBe(0);
  });

  it('every node on a route really exists', () => {
    const route = findRoute(exitNode('C7'), 'STAND_A11')!;
    for (const id of route.nodes) expect(() => getNode(id)).not.toThrow();
  });
});
