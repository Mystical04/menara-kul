/**
 * Simulation numbers. Distances are map virtual px (1 px = 10 m), times are seconds of game time.
 * The gameplay numbers live in data/balance.json so they can be tuned in one place; this file
 * gives them their names in the code.
 */
import balance from '../../data/balance.json';

export const TICK_SECONDS = 0.1; // the simulation runs 10 times per (game) second

export const SPEED = balance.speed; // px/s: air, final, landing (touchdown -> exit), taxi, pushback
export const TAKEOFF_ACCELERATION = balance.takeoff.acceleration; // px/s every second
export const LIFTOFF_DISTANCE = balance.takeoff.liftoffDistance; // px of take-off roll

export const TURNAROUND_SECONDS = balance.turnaroundSeconds;
export const HOLDING_FUEL_SECONDS = balance.holdingFuelSeconds;
export const MINIMUM_FUEL_SECONDS = balance.minimumFuelSeconds; // the pilot calls "minimum fuel"

// MVP runway set-up (Phase 4 makes these depend on the active runway)
export const LANDING_EXIT = 'C7'; // landing aircraft leave 14R here
export const DEPARTURE_HOLDING_POINT = 'HP_C1'; // departures wait here before lining up

// Conflict rules (task 3.2): see conflicts.ts. JSON has no PI, so the angle is stored in degrees.
const { giveWayAngleDegrees, ...conflict } = balance.conflict;
export const CONFLICT = { ...conflict, giveWayAngle: (giveWayAngleDegrees * Math.PI) / 180 };
