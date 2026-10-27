/**
 * The game clock: turns real time into simulation ticks ("fix your timestep"), at a speed
 * the player picks. Pure function, no React, so it can be tested.
 */
import { TICK_SECONDS } from '@/sim/constants';

export type Speed = 0 | 1 | 2; // 0 = paused

/** Longest real gap one frame may count: after the app was in the background, don't catch up. */
export const MAX_FRAME_SECONDS = 0.25;
const EPSILON = 1e-9; // 0.1 can't be stored exactly; without this, 1 s of frames gives 9 ticks

/**
 * Adds one screen frame of real time (times the speed) to the accumulator and says how many
 * ticks to run now. What's left over stays in the accumulator for the next frame.
 */
export function stepClock(
  accumulator: number,
  frameSeconds: number,
  speed: Speed,
): { ticks: number; accumulator: number } {
  let acc = accumulator + Math.min(MAX_FRAME_SECONDS, frameSeconds) * speed;
  let ticks = 0;
  while (acc >= TICK_SECONDS - EPSILON) {
    ticks++;
    acc -= TICK_SECONDS;
  }
  return { ticks, accumulator: Math.max(0, acc) };
}
