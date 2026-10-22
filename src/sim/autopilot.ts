/**
 * A robot controller for testing: gives every aircraft the obvious next command.
 * The DEV toolbar's AUTO switch turns it on. It plays safe, not well. Pure simulation code.
 */
import { DEPARTURE_HOLDING_POINT } from './constants';
import { getFix } from './klia';
import { freeGates } from './select';
import { type World, giveCommand } from './world';

/** Call once per tick (after `tick` and the shift's `step`). */
export function runAutopilot(world: World) {
  const planes = [...world.planes.values()];
  // `let`, because each clearance below changes the picture for the planes after it
  let runwayBusy = planes.some((p) => ['landing', 'linedUp', 'takeoff'].includes(p.ac.phase));
  let anyOnFinal = planes.some((p) => p.ac.phase === 'final');

  for (const p of planes) {
    const id = p.ac.id;
    switch (p.ac.phase) {
      case 'approaching': {
        // like a real controller: clear it to land when it's near the final fix (otherwise it holds)
        const faf = getFix(p.arrival!.route.at(-1)!);
        const nearFinalFix = Math.hypot(faf.x - p.x, faf.y - p.y) < 60;
        if (nearFinalFix && !runwayBusy && !anyOnFinal)
          anyOnFinal = giveCommand(world, id, { type: 'land' }).ok;
        break;
      }
      case 'holding':
        if (!runwayBusy && !anyOnFinal) anyOnFinal = giveCommand(world, id, { type: 'land' }).ok;
        break;
      case 'vacated': {
        const free = freeGates(world);
        const gate = free.find((g) => g.kind === 'stand') ?? free[0]; // contact stands first
        if (gate) giveCommand(world, id, { type: 'taxiToGate', gate: gate.id });
        break;
      }
      case 'atGate':
        if (p.ac.turnaroundLeft === 0) giveCommand(world, id, { type: 'pushBack' });
        break;
      case 'holdingShort':
        if (!runwayBusy && !anyOnFinal && p.node === DEPARTURE_HOLDING_POINT)
          runwayBusy = giveCommand(world, id, { type: 'lineUp' }).ok;
        break;
      case 'linedUp':
        // wait until it has rolled onto the runway, then go
        if (!anyOnFinal && p.next >= p.path.length)
          giveCommand(world, id, { type: 'clearedForTakeoff' });
        break;
    }
  }
}
