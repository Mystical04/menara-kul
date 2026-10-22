/**
 * Simulation numbers. Distances are map virtual px (1 px = 10 m), times are REAL seconds.
 * First guesses: Phase 3 moves these into data/balance.json and Phase 6 tunes them.
 */

export const MINIMUM_FUEL_SECONDS = 30; // below this the pilot calls "minimum fuel"
export const TICK_SECONDS = 0.1; // the simulation runs 10 times per second

export const SPEED = {
  air: 40, // px/s: arrivals, holding, go-arounds, climb-out
  final: 30, // px/s: final approach
  landingTouchdown: 30, // px/s at the threshold...
  landingExit: 8, // ...slowing to this at the runway exit
  taxi: 10, // px/s
  pushback: 4, // px/s
};
export const TAKEOFF_ACCELERATION = 12; // px/s every second
export const LIFTOFF_DISTANCE = 220; // px of take-off roll before the wheels leave the ground

export const TURNAROUND_SECONDS = 60;
export const HOLDING_FUEL_SECONDS = 90;

// MVP runway set-up (Phase 4 makes these depend on the active runway)
export const LANDING_EXIT = 'C7'; // landing aircraft leave 14R here
export const DEPARTURE_HOLDING_POINT = 'HP_C1'; // departures wait here before lining up

// Conflict rules (task 3.2). Distances in map px (1 px = 10 m), squeezed like everything else.
export const CONFLICT = {
  shortFinal: 60, // px from the threshold: inside this, a pilot goes around if the runway isn't clear
  airSeparation: 40, // px: two flying aircraft closer than this = loss of separation (near-miss)
  airCollision: 8, // px: mid-air collision
  groundSeparation: 10, // px: two aircraft on the ground closer than this = near-miss
  groundCollision: 6, // px: ground collision
  followDistance: 20, // px: a taxiing aircraft stops this far behind traffic ahead
  giveWayAngle: Math.PI / 5, // 36°: "ahead" = within this angle of the nose
  release: 1.25, // a near-miss is over when they are this many times the limit apart again
};
