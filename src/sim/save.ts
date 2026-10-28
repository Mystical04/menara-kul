/**
 * Reading saves back. A save comes from the phone's storage, so it can be anything: from an
 * older version of the game, damaged, or edited by hand. These functions turn whatever was
 * stored into data the game can trust, and never throw. Pure code: no React, no storage.
 *
 *   - Shifts and upgrades the game doesn't know any more are dropped (renamed in an update).
 *   - Numbers are checked and kept in range; anything missing gets its new-career value.
 */
import { CAREER, type CareerProgress, NEW_CAREER, type ShiftResult } from './career';
import { UPGRADES } from './upgrades';

/** Bump this when the saved shape changes, and add a step to the store's `migrate`. */
export const SAVE_VERSION = 1;

export type Settings = {
  radioVoice: boolean; // read radio calls out loud
};

export const DEFAULT_SETTINGS: Settings = { radioVoice: true };

/** The saved career, checked. Anything unusable becomes a new career. */
export function readCareer(saved: unknown): CareerProgress {
  if (!isRecord(saved)) return NEW_CAREER;
  return {
    reputation: wholeNumber(saved.reputation, 0),
    results: readResults(saved.results),
    owned: readOwned(saved.owned),
  };
}

/** The saved settings, checked. Missing or wrong values get their defaults. */
export function readSettings(saved: unknown): Settings {
  if (!isRecord(saved)) return DEFAULT_SETTINGS;
  return {
    radioVoice:
      typeof saved.radioVoice === 'boolean' ? saved.radioVoice : DEFAULT_SETTINGS.radioVoice,
  };
}

function readResults(saved: unknown): Record<string, ShiftResult> {
  const results: Record<string, ShiftResult> = {};
  if (!isRecord(saved)) return results;
  for (const shift of CAREER) {
    const r = saved[shift.id];
    if (!isRecord(r)) continue;
    results[shift.id] = {
      stars: Math.min(3, wholeNumber(r.stars, 0)),
      bestPoints: wholeNumber(r.bestPoints, 0),
      played: wholeNumber(r.played, 0),
    };
  }
  return results;
}

function readOwned(saved: unknown): string[] {
  if (!Array.isArray(saved)) return [];
  const known = new Set(UPGRADES.map((u) => u.id));
  // keep the order they were bought in, once each
  return [...new Set(saved)].filter((id): id is string => typeof id === 'string' && known.has(id));
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A whole number, 0 or more; `fallback` if it isn't a number at all. */
const wholeNumber = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
