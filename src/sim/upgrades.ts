/**
 * Upgrades bought with reputation (RP) between shifts, and what they do to the airport.
 * The list lives in data/unlocks.json. Pure simulation code: no React.
 *
 *   Upgrades improve what you have (faster crews, a rapid exit taxiway).
 *   Unlocks open new parts of the map, and bring more traffic with them.
 *   Bigger unlocks also need a number of stars, so they come from playing well.
 */
import data from '../../data/unlocks.json';

import { type Airport, BASE_AIRPORT } from './airport';
import { type CareerProgress, totalStars } from './career';

export type UpgradeEffect = {
  opens?: string; // a map area, by its "requires" id
  turnaroundFactor?: number; // turnaround time x this
  exitSpeedFactor?: number; // runway exit speed x this
  extraArrivals?: number; // more arrivals in every shift
};

export type Upgrade = {
  id: string;
  name: string;
  about: string;
  rp: number; // cost
  stars: number; // total career stars needed first
  effect: UpgradeEffect;
};

export const UPGRADES: Upgrade[] = data.upgrades;

/** The airport you get with these upgrades. */
export function airportWith(owned: readonly string[]): Airport {
  return UPGRADES.filter((u) => owned.includes(u.id)).reduce<Airport>(
    (airport, { effect }) => ({
      unlocked: effect.opens ? new Set([...airport.unlocked, effect.opens]) : airport.unlocked,
      turnaroundSeconds: airport.turnaroundSeconds * (effect.turnaroundFactor ?? 1),
      landingExitSpeed: airport.landingExitSpeed * (effect.exitSpeedFactor ?? 1),
      extraArrivals: airport.extraArrivals + (effect.extraArrivals ?? 0),
    }),
    BASE_AIRPORT,
  );
}

export type BuyCheck = { ok: true } | { ok: false; reason: string };

/** Can the player buy this right now? If not, the reason is short enough for a button. */
export function canBuy(progress: CareerProgress, upgrade: Upgrade): BuyCheck {
  if (progress.owned.includes(upgrade.id)) return { ok: false, reason: 'OWNED' };
  const stars = totalStars(progress);
  if (stars < upgrade.stars) return { ok: false, reason: `NEED ${upgrade.stars - stars} MORE ★` };
  if (progress.reputation < upgrade.rp)
    return { ok: false, reason: `NEED ${upgrade.rp - progress.reputation} MORE RP` };
  return { ok: true };
}

/** Buys an upgrade. Returns a NEW progress object; the old one isn't changed. */
export function buyUpgrade(
  progress: CareerProgress,
  upgradeId: string,
): { ok: true; progress: CareerProgress } | { ok: false; reason: string } {
  const upgrade = UPGRADES.find((u) => u.id === upgradeId);
  if (!upgrade) return { ok: false, reason: 'No such upgrade' };
  const check = canBuy(progress, upgrade);
  if (!check.ok) return check;
  return {
    ok: true,
    progress: {
      ...progress,
      reputation: progress.reputation - upgrade.rp,
      owned: [...progress.owned, upgrade.id],
    },
  };
}
