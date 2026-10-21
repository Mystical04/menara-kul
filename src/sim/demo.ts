/**
 * A self-playing demo for Phase 2: arrivals keep coming and an "autopilot" gives every command,
 * so you can watch the simulation move before the command panel exists (task 2.6).
 * Pure simulation code: no React.
 */
import { DEPARTURE_HOLDING_POINT } from './constants';
import { getFix } from './klia';
import { type World, createWorld, giveCommand, spawnArrival, spawnParked } from './world';

const GATES = ['STAND_A3', 'STAND_A5', 'STAND_A7', 'STAND_A9', 'STAND_A11', 'STAND_A13'];
const ARRIVAL_ROUTES = ['ARR_14R_W', 'ARR_14R_NW', 'ARR_14R_SW'];
const AIRLINES = ['LKS', 'SLT', 'RMB', 'TRX'];
const SECONDS_BETWEEN_ARRIVALS = 40;

export type Demo = { world: World; step: () => void };

export function createDemo(): Demo {
  const world = createWorld();
  spawnParked(world, 'SLT37', 'STAND_A9', 'DEP_14R_NE', 5);
  spawnParked(world, 'TRX88', 'STAND_A5', 'DEP_14R_E', 40);
  let nextArrival = 2; // seconds
  let count = 0;

  /** Call once per tick (after `tick`): spawns traffic and gives the obvious command to each plane. */
  function step() {
    if (world.time >= nextArrival) {
      const airline = AIRLINES[count % AIRLINES.length];
      spawnArrival(
        world,
        `${airline}${100 + count * 37}`,
        ARRIVAL_ROUTES[count % ARRIVAL_ROUTES.length],
      );
      count++;
      nextArrival += SECONDS_BETWEEN_ARRIVALS;
    }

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
          if (nearFinalFix && !runwayBusy && !anyOnFinal) {
            anyOnFinal = giveCommand(world, id, { type: 'land' }).ok;
          }
          break;
        }
        case 'holding':
          if (!runwayBusy && !anyOnFinal) anyOnFinal = giveCommand(world, id, { type: 'land' }).ok;
          break;
        case 'vacated': {
          const taken = new Set(planes.map((q) => q.ac.gate));
          const gate = GATES.find((g) => !taken.has(g));
          if (gate) giveCommand(world, id, { type: 'taxiToGate', gate });
          break;
        }
        case 'atGate':
          if (p.ac.turnaroundLeft === 0) giveCommand(world, id, { type: 'pushBack' });
          break;
        case 'holdingShort':
          if (!runwayBusy && !anyOnFinal && p.node === DEPARTURE_HOLDING_POINT) {
            runwayBusy = giveCommand(world, id, { type: 'lineUp' }).ok;
          }
          break;
        case 'linedUp':
          // wait until it has rolled onto the runway, then go
          if (!anyOnFinal && p.next >= p.path.length)
            giveCommand(world, id, { type: 'clearedForTakeoff' });
          break;
      }
    }
  }

  return { world, step };
}
