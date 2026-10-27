import { stepClock } from '../src/render/gameClock';

/** Runs `frames` screen frames of `frameSeconds` each and counts the ticks. */
function ticksFor(frames: number, frameSeconds: number, speed: 0 | 1 | 2) {
  let accumulator = 0;
  let ticks = 0;
  for (let i = 0; i < frames; i++) {
    const step = stepClock(accumulator, frameSeconds, speed);
    accumulator = step.accumulator;
    ticks += step.ticks;
  }
  return ticks;
}

describe('stepClock', () => {
  it('runs 10 ticks per second at 1x, at 60 frames per second', () => {
    expect(ticksFor(60, 1 / 60, 1)).toBe(10);
    expect(ticksFor(600, 1 / 60, 1)).toBe(100);
  });

  it('runs twice as many at 2x', () => {
    expect(ticksFor(60, 1 / 60, 2)).toBe(20);
  });

  it('runs none while paused, and keeps what was left over', () => {
    expect(ticksFor(600, 1 / 60, 0)).toBe(0);
    expect(stepClock(0.05, 1 / 60, 0)).toEqual({ ticks: 0, accumulator: 0.05 });
  });

  it('does not try to catch up after a long gap (the app was in the background)', () => {
    expect(stepClock(0, 5, 1).ticks).toBe(2); // 0.25 s at most, not 50 ticks
  });
});
