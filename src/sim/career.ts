/**
 * Career mode: a series of shifts that open one after another, the stars earned on each, and
 * reputation (RP), the currency the upgrades in task 4.2 are bought with.
 * The shifts and the RP numbers live in data/career.json. Pure simulation code: no React.
 *
 * Rules (from the pre-production plan):
 *   - A shift opens once the one before it has at least one star.
 *   - A finished shift earns score ÷ 10 RP, plus 50 RP per star. A collision earns nothing.
 *   - Stars count once per shift: your best. So replaying an easy shift earns RP, not stars,
 *     and the big unlocks (which need stars) come from playing well.
 */
import data from '../../data/career.json';

import { FIRST_SHIFT, type ShiftConfig } from './schedule';
import type { ShiftScore } from './score';

export type CareerShift = {
  id: string;
  name: string; // "EVENING PEAK"
  clock: string; // when the shift starts, local time: "18:00"
  about: string; // one line for the career screen
  config: ShiftConfig;
};

export const CAREER: CareerShift[] = data.shifts.map((s) => ({
  id: s.id,
  name: s.name,
  clock: s.clock,
  about: s.about,
  config: { ...FIRST_SHIFT, ...s.traffic, wind: s.wind },
}));

export const careerShift = (id: string | undefined): CareerShift =>
  CAREER.find((s) => s.id === id) ?? CAREER[0];

/** Your best on one shift. */
export type ShiftResult = { stars: number; bestPoints: number; played: number };

/** Everything the career remembers (task 4.3 saves this on the phone). */
export type CareerProgress = {
  reputation: number; // RP to spend
  results: Record<string, ShiftResult>; // by shift id; missing = never finished
  owned: string[]; // upgrades bought, by id (see upgrades.ts)
};

export const NEW_CAREER: CareerProgress = { reputation: 0, results: {}, owned: [] };

/** RP for one finished shift. */
export function reputationFor(score: ShiftScore): number {
  if (score.collision) return 0;
  const { pointsPerRP, perStar } = data.reputation;
  return Math.max(0, Math.floor(score.points / pointsPerRP)) + perStar * score.stars;
}

/** Only the shift results, for the questions below that don't need RP or upgrades. */
type Results = Pick<CareerProgress, 'results'>;

/** Best stars of every shift, added up: what the big unlocks ask for. */
export const totalStars = (progress: Results) =>
  Object.values(progress.results).reduce((sum, r) => sum + r.stars, 0);

export const starsOf = (progress: Results, shiftId: string) =>
  progress.results[shiftId]?.stars ?? 0;

/** The first shift is always open; every other one needs a star on the shift before it. */
export function isOpen(progress: Results, index: number): boolean {
  return index === 0 || starsOf(progress, CAREER[index - 1].id) > 0;
}

export type ShiftOutcome = {
  progress: CareerProgress; // the career after this shift
  earned: number; // RP earned
  newBest: boolean; // more stars than ever before on this shift
  opened: CareerShift | null; // the next shift, if this result just opened it
};

/** Adds a finished shift to the career. Returns a NEW progress object; the old one isn't changed. */
export function recordShift(
  progress: CareerProgress,
  shiftId: string,
  score: ShiftScore,
): ShiftOutcome {
  const index = CAREER.findIndex((s) => s.id === shiftId);
  const before = progress.results[shiftId] ?? { stars: 0, bestPoints: 0, played: 0 };
  const earned = reputationFor(score);
  const next = CAREER[index + 1] ?? null;
  const wasOpen = next !== null && isOpen(progress, index + 1);

  const updated: CareerProgress = {
    ...progress,
    reputation: progress.reputation + earned,
    results: {
      ...progress.results,
      [shiftId]: {
        stars: Math.max(before.stars, score.stars),
        bestPoints: Math.max(before.bestPoints, score.points),
        played: before.played + 1,
      },
    },
  };
  return {
    progress: updated,
    earned,
    newBest: score.stars > before.stars,
    opened: next && !wasOpen && isOpen(updated, index + 1) ? next : null,
  };
}
