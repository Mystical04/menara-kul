import { spokenCallsign, spokenRunway } from '../src/sim/radio';
import {
  type World,
  createWorld,
  giveCommand,
  spawnArrival,
  spawnParked,
  tick,
} from '../src/sim/world';

function runUntil(world: World, done: () => boolean, maxSeconds = 300) {
  const start = world.time;
  while (!done()) {
    if (world.time - start > maxSeconds) throw new Error(`Timed out after ${maxSeconds}s`);
    tick(world);
  }
}
const said = (world: World) => world.radio.map((c) => `${c.speaker}: ${c.text}`);

describe('radio', () => {
  it('speaks callsigns and runways the way pilots say them', () => {
    expect(spokenCallsign('LKS214')).toBe('LANGKASUKA 214');
    expect(spokenCallsign('XYZ1')).toBe('XYZ1'); // unknown airline: left as it is
    expect(spokenRunway('14R')).toBe('14 Right');
    expect(spokenRunway('15')).toBe('15');
  });

  it('a full arrival: inbound call, landing clearance, vacated call, taxi clearance', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'LKS214', 'ARR_14R_W');
    expect(world.radio[0]).toMatchObject({
      speaker: 'pilot',
      request: true,
      text: 'Lumpur Tower, LANGKASUKA 214, inbound for runway 14 Right.',
    });

    giveCommand(world, plane.ac.id, { type: 'land' });
    runUntil(world, () => plane.ac.phase === 'vacated');
    giveCommand(world, plane.ac.id, { type: 'taxiToGate', gate: 'STAND_A3' });

    expect(said(world)).toEqual([
      'pilot: Lumpur Tower, LANGKASUKA 214, inbound for runway 14 Right.',
      'atc: LANGKASUKA 214, runway 14 Right, wind calm, cleared to land.',
      'pilot: Cleared to land runway 14 Right, LANGKASUKA 214.',
      'pilot: Lumpur Ground, LANGKASUKA 214, runway vacated via C7, request taxi to stand.',
      expect.stringMatching(/^atc: LANGKASUKA 214, taxi to stand A3 via C7, .+\.$/),
      expect.stringMatching(/^pilot: Taxi to stand A3 via C7, .+, LANGKASUKA 214\.$/),
    ]);
  });

  it('a full departure: push request, push approval, taxi clearance, ready call, take-off clearance', () => {
    const world = createWorld();
    const plane = spawnParked(world, 'SLT37', 'STAND_A9', 'DEP_14R_E', 2);
    runUntil(world, () => plane.ac.turnaroundLeft === 0);
    expect(world.radio.at(-1)).toMatchObject({
      request: true,
      text: 'Lumpur Ground, SELAT 37, stand A9, request push and start.',
    });

    giveCommand(world, plane.ac.id, { type: 'pushBack' });
    runUntil(world, () => plane.ac.phase === 'holdingShort');
    giveCommand(world, plane.ac.id, { type: 'lineUp' });
    giveCommand(world, plane.ac.id, { type: 'clearedForTakeoff' });

    const lines = said(world);
    expect(lines).toContain('atc: SELAT 37, push and start approved.');
    expect(
      lines.find((l) => l.startsWith('atc: SELAT 37, taxi to holding point C1, runway 14 Right')),
    ).toBeDefined();
    expect(lines).toContain(
      'pilot: Lumpur Tower, SELAT 37, holding point C1, ready for departure.',
    );
    expect(lines.slice(-4)).toEqual([
      'atc: SELAT 37, runway 14 Right, line up and wait.',
      'pilot: Line up and wait runway 14 Right, SELAT 37.',
      'atc: SELAT 37, runway 14 Right, wind calm, cleared for take-off.',
      'pilot: Cleared for take-off runway 14 Right, SELAT 37.',
    ]);
  });

  it('an ignored arrival holds, calls minimum fuel, then diverts', () => {
    const world = createWorld();
    spawnArrival(world, 'RMB602', 'ARR_14R_SW');
    runUntil(world, () => world.planes.size === 0);
    expect(said(world)).toEqual([
      'pilot: Lumpur Tower, RIMBA 602, inbound for runway 14 Right.',
      'pilot: RIMBA 602, no landing clearance, proceeding to KIDOT to hold.',
      'pilot: RIMBA 602, established in the hold at KIDOT.',
      'pilot: RIMBA 602, minimum fuel.',
      'pilot: RIMBA 602, unable further holding, diverting to Penang.',
    ]);
  });

  it('go-around: instruction, read-back, then the hold at the end of the missed approach', () => {
    const world = createWorld();
    const plane = spawnArrival(world, 'TRX88', 'ARR_14R_SW');
    giveCommand(world, plane.ac.id, { type: 'land' });
    giveCommand(world, plane.ac.id, { type: 'goAround' });
    runUntil(world, () => plane.orbit !== null);
    expect(said(world).slice(-3)).toEqual([
      'atc: TERATAI 88, go around, I say again, go around.',
      'pilot: Going around, TERATAI 88.',
      'pilot: TERATAI 88, established in the hold at NIPAR.',
    ]);
  });

  it('keeps only the most recent calls', () => {
    const world = createWorld();
    for (let i = 0; i < 60; i++) spawnArrival(world, `LKS${i}`, 'ARR_14R_W');
    expect(world.radio).toHaveLength(50);
    expect(world.radio.at(-1)!.text).toContain('LANGKASUKA 59');
  });
});
