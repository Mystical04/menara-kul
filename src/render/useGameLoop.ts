import { useEffect, useRef } from 'react';

import { TICK_SECONDS } from '@/sim/constants';

type Callbacks = {
  paused?: boolean; // no ticks; frames keep drawing the frozen picture
  onTick: () => void; // runs exactly 10 times per (game) second: move the simulation here
  onFrame: (alpha: number) => void; // runs once per screen frame: draw here
};

/**
 * Fixed-timestep game loop ("fix your timestep").
 * The screen refreshes ~60 times a second, the simulation steps 10 times a second.
 * `alpha` (0..1) says how far we are between the last tick and the next one, so drawing
 * can place each plane smoothly between its previous and current position.
 */
export function useGameLoop({ paused = false, onTick, onFrame }: Callbacks) {
  // keep the latest callbacks without restarting the loop when they change
  const callbacks = useRef({ paused, onTick, onFrame });
  useEffect(() => {
    callbacks.current = { paused, onTick, onFrame };
  });

  useEffect(() => {
    let frameId = 0;
    let last = performance.now();
    let accumulator = 0; // real time not yet turned into ticks

    const frame = (now: number) => {
      if (callbacks.current.paused) {
        // time stands still: no ticks, and the same in-between position, so planes don't wobble
        last = now;
        callbacks.current.onFrame(accumulator / TICK_SECONDS);
        frameId = requestAnimationFrame(frame);
        return;
      }
      // cap the gap: after a pause (app in background) don't try to catch up minutes of ticks
      accumulator += Math.min(0.25, (now - last) / 1000);
      last = now;
      while (accumulator >= TICK_SECONDS) {
        callbacks.current.onTick();
        accumulator -= TICK_SECONDS;
      }
      callbacks.current.onFrame(accumulator / TICK_SECONDS);
      frameId = requestAnimationFrame(frame);
    };

    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, []);
}
