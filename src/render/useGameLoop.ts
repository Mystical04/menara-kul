import { useEffect, useRef } from 'react';

import { TICK_SECONDS } from '@/sim/constants';

import { type Speed, stepClock } from './gameClock';

type Callbacks = {
  onTick: () => void; // runs exactly 10 times per (game) second: move the simulation here
  onFrame: (alpha: number) => void; // runs once per screen frame: draw here
  speed: Speed; // 0 = paused, 1 = normal, 2 = double speed
};

/**
 * Fixed-timestep game loop ("fix your timestep").
 * The screen refreshes ~60 times a second, the simulation steps 10 times a (game) second.
 * At 2x speed it simply runs twice as many ticks per real second; paused, it runs none but
 * keeps drawing, so the map can still be panned and aircraft selected.
 * `alpha` (0..1) says how far we are between the last tick and the next one, so drawing
 * can place each plane smoothly between its previous and current position.
 */
export function useGameLoop({ onTick, onFrame, speed }: Callbacks) {
  // keep the latest callbacks and speed without restarting the loop when they change
  const latest = useRef({ onTick, onFrame, speed });
  useEffect(() => {
    latest.current = { onTick, onFrame, speed };
  });

  useEffect(() => {
    let frameId = 0;
    let last = performance.now();
    let accumulator = 0; // game time not yet turned into ticks

    const frame = (now: number) => {
      const step = stepClock(accumulator, (now - last) / 1000, latest.current.speed);
      last = now;
      accumulator = step.accumulator;
      for (let i = 0; i < step.ticks; i++) latest.current.onTick();
      latest.current.onFrame(accumulator / TICK_SECONDS);
      frameId = requestAnimationFrame(frame);
    };

    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, []);
}
