import { useSyncExternalStore } from 'react';

import { useCareer } from './career';
import { useSettings } from './settings';

const SAVED = [useCareer, useSettings];

const allLoaded = () => SAVED.every((store) => store.persist.hasHydrated());

const subscribe = (onChange: () => void) => {
  const stops = SAVED.map((store) => store.persist.onFinishHydration(onChange));
  return () => stops.forEach((stop) => stop());
};

/**
 * True once every save has been read from the phone. Reading is asynchronous, so for a moment
 * after start-up the stores hold a new career; nothing should be shown (or saved) before this.
 */
export const useSavesLoaded = () => useSyncExternalStore(subscribe, allLoaded, allLoaded);
