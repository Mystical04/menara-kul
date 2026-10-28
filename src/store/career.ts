import { create } from 'zustand';

import { type CareerProgress, NEW_CAREER, type ShiftOutcome, recordShift } from '@/sim/career';
import type { ShiftScore } from '@/sim/score';
import { buyUpgrade } from '@/sim/upgrades';

type CareerStore = CareerProgress & {
  /** Adds a finished shift to the career and says what it earned. */
  finishShift: (shiftId: string, score: ShiftScore) => ShiftOutcome;
  /** Spends RP on an upgrade. Returns false if it can't be bought (the shop shows why). */
  buyUpgrade: (upgradeId: string) => boolean;
  resetCareer: () => void;
};

/** Just the career data, without the actions. */
const progressOf = ({ reputation, results, owned }: CareerStore): CareerProgress => ({
  reputation,
  results,
  owned,
});

/** The career, shared by every screen that needs it. (Task 4.3 saves it on the phone.) */
export const useCareer = create<CareerStore>()((set, get) => ({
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
}));
