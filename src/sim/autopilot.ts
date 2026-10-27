/**
 * Robot controllers, for testing and balancing:
 *   runAutopilot          an instant, perfect controller (the DEV toolbar's AUTO switch)
 *   createSimulatedPlayer a slower, human-like one, for balance tests: how does a beginner do?
 * Both give every aircraft the obvious next command. They play safe, not clever.
 * Pure simulation code.
 */
import type { Command } from './aircraft';
import { DEPARTURE_HOLDING_POINT } from './constants';
import { getFix } from './klia';
import { isWaitingForYou } from './radio';
import { freeGates } from './select';
import { type World, giveCommand } from './world';

/** Gives a command; returns true if it was accepted. */
type Give = (planeId: string, command: Command) => boolean;

/** How a simulated player plays, in seconds. */
export type PlayerModel = {
  reaction: number; // from an aircraft needing something until the player acts on it
  busy: number; // at least this long between two commands (one finger, one thing at a time)
};

/** Call once per tick (after `tick` and the shift's `step`). */
export function runAutopilot(world: World) {
  decide(world, (id, command) => giveCommand(world, id, command).ok);
}

/** A human-like controller. Returns a function to call once per tick, like runAutopilot. */
export function createSimulatedPlayer({ reaction, busy }: PlayerModel) {
  const noticed = new Map<string, { state: string; since: number }>(); // plane id -> when it changed
  let lastCommand = -Infinity;

  return (world: World) => {
    for (const p of world.planes.values()) {
      const state = p.ac.phase + (isWaitingForYou(p) ? '!' : ''); // e.g. turnaround finished
      if (noticed.get(p.ac.id)?.state !== state) noticed.set(p.ac.id, { state, since: world.time });
    }
    decide(world, (id, command) => {
      const tooSoon = world.time - noticed.get(id)!.since < reaction;
      if (tooSoon || world.time - lastCommand < busy) return false;
      const ok = giveCommand(world, id, command).ok;
      if (ok) lastCommand = world.time;
      return ok;
    });
  };
}

/** The decisions themselves: the obvious next command for every aircraft. */
function decide(world: World, give: Give) {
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
        if (nearFinalFix && !runwayBusy && !anyOnFinal) anyOnFinal = give(id, { type: 'land' });
        break;
      }
      case 'holding':
        if (!runwayBusy && !anyOnFinal) anyOnFinal = give(id, { type: 'land' });
        break;
      case 'vacated': {
        const free = freeGates(world);
        const gate = free.find((g) => g.kind === 'stand') ?? free[0]; // contact stands first
        if (gate) give(id, { type: 'taxiToGate', gate: gate.id });
        break;
      }
      case 'atGate':
        if (p.ac.turnaroundLeft === 0) give(id, { type: 'pushBack' });
        break;
      case 'holdingShort':
        if (!runwayBusy && !anyOnFinal && p.node === DEPARTURE_HOLDING_POINT)
          runwayBusy = give(id, { type: 'lineUp' });
        break;
      case 'linedUp':
        // wait until it has rolled onto the runway, then go
        if (!anyOnFinal && p.next >= p.path.length) give(id, { type: 'clearedForTakeoff' });
        break;
    }
  }
}
