import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { type CareerProgress, NEW_CAREER, type ShiftOutcome, recordShift } from '@/sim/career';
import { SAVE_VERSION, readCareer } from '@/sim/save';
import type { ShiftScore } from '@/sim/score';
import { buyUpgrade } from '@/sim/upgrades';

import { saveStorage } from './storage';

/** The key the career is saved under on the phone. */
export const CAREER_SAVE = 'menara-kul.career';

type CareerStore = CareerProgress & {
  /** Adds a finished shift to the career and says what it earned. */
  finishShift: (shiftId: string, score: ShiftScore) => ShiftOutcome;
  /** Spends RP on an upgrade. Returns false if it can't be bought (the shop shows why). */
  buyUpgrade: (upgradeId: string) => boolean;
  /** Starts the career over: every star, RP and upgrade is gone (the save too). */
  resetCareer: () => void;
};

/** Just the career data, without the actions: this is what gets saved. */
const progressOf = ({ reputation, results, owned }: CareerStore): CareerProgress => ({
  reputation,
  results,
  owned,
});

/**
 * The career, shared by every screen that needs it, and saved on the phone after every change
 * (a finished shift, a purchase, a reset). It's read back when the app starts; the root layout
 * waits for that (see useSavesLoaded).
 */
export const useCareer = create<CareerStore>()(
  persist(
    (set, get) => ({
      ...NEW_CAREER,
      finishShift: (shiftId, score) => {
        const outcome = recordShift(progressOf(get()), shiftId, score);
        set(outcome.progress);
        return outcome;
      },
      buyUpgrade: (upgradeId) => {
        const result = buyUpgrade(progressOf(get()), upgradeId);
        if (result.ok) set(result.progress);
        return result.ok;
      },
      resetCareer: () => set(NEW_CAREER),
    }),
    {
      name: CAREER_SAVE,
      version: SAVE_VERSION,
      storage: saveStorage,
      partialize: progressOf, // save the data, not the functions
      // a save from an older version: readCareer below checks every field anyway,
      // so there's nothing to convert yet. Add a step here when the saved shape changes.
      migrate: (saved) => saved as CareerProgress,
      // whatever was stored is checked before the game uses it
      merge: (saved, current) => ({ ...current, ...readCareer(saved) }),
    },
  ),
);
