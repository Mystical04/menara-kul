/**
 * Lock icons on locked areas. x, y = centre of the icon, in map virtual px.
 * An unlock that opens areas far apart (e.g. Terminal 2 + its runway) gets one icon per area.
 */
export type LockBadgeInfo = {
  unlockId: string; // matches "requires" in tools/map/klia-layout.json
  name: string;
  cost: string; // shown in the unlock panel in Phase 4
  x: number;
  y: number;
};

// TODO Phase 4: move these into data/unlocks.json with the real unlock logic.
export const LOCK_BADGES: LockBadgeInfo[] = [
  { unlockId: 'gates_ets', name: '+4 gates (A2–A8)', cost: '300 RP · 5★', x: 468, y: 216 },
  { unlockId: 'runway_b', name: 'Runway 14L/32R', cost: '800 RP · 15★', x: 400, y: 56 },
  { unlockId: 'satellite', name: 'Satellite A', cost: '1,000 RP · 20★', x: 580, y: 192 },
  { unlockId: 'cargo', name: 'Cargo apron', cost: '1,200 RP', x: 704, y: 200 },
  {
    unlockId: 'terminal_2',
    name: 'Terminal 2 + Runway 15/33',
    cost: '2,000 RP · 30★',
    x: 520,
    y: 424,
  },
  // same unlock, second padlock: the runway is far from the terminal and would look open without one
  {
    unlockId: 'terminal_2',
    name: 'Terminal 2 + Runway 15/33',
    cost: '2,000 RP · 30★',
    x: 620,
    y: 544,
  },
];
