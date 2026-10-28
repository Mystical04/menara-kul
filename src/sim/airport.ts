/**
 * The airport as the career has built it: which areas are open, and how fast the crews are.
 * Upgrades (upgrades.ts) turn a list of bought ids into one of these. Pure simulation code: no React.
 */
import { SPEED, TURNAROUND_SECONDS } from './constants';

export type Airport = {
  unlocked: ReadonlySet<string>; // map areas opened, by their "requires" id (gates_ets, runway_b...)
  turnaroundSeconds: number; // how long an arrival stays at the gate
  landingExitSpeed: number; // px/s at the end of the landing roll
  extraArrivals: number; // a bigger airport gets more traffic every shift
};

/** A new career: only the starting areas, normal crews. */
export const BASE_AIRPORT: Airport = {
  unlocked: new Set(),
  turnaroundSeconds: TURNAROUND_SECONDS,
  landingExitSpeed: SPEED.landingExit,
  extraArrivals: 0,
};

/** Is something with this `requires` open? Things without one are always open. */
export const isOpenArea = (airport: Airport, requires: string | null | undefined) =>
  !requires || airport.unlocked.has(requires);
