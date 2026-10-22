import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Shift } from '@/sim/shift';
import { type UpcomingFlight, clockText, upcomingFlights } from '@/sim/upcoming';

import { PALETTE, UI_FONT } from './theme';
import { useUiRefresh } from './useUiRefresh';

const ROWS = 6; // how many upcoming flights to show
const SOON = 20; // seconds: the countdown turns yellow, time to plan for it

type Props = {
  shift: Shift;
  onSelect: (planeId: string) => void; // tap a departure to select its parked aircraft
};

/** Top-right board: the next arrivals and departures, so you can plan before they call. */
export function ScheduleBoard({ shift, onSelect }: Props) {
  // `world` is mutated in place, so the React Compiler would cache a stale board
  'use no memo';
  useUiRefresh(250);
  const [open, setOpen] = useState(true);

  const flights = upcomingFlights(shift).slice(0, ROWS);
  const timeLeft = shift.config.length - shift.world.time;

  return (
    <View style={styles.board}>
      <Pressable style={styles.header} onPress={() => setOpen((v) => !v)}>
        <Text style={styles.title}>{open ? '-' : '+'} NEXT</Text>
        <Text style={styles.clock}>SHIFT {clockText(timeLeft)}</Text>
      </Pressable>
      {open &&
        (flights.length === 0 ? (
          <Text style={styles.empty}>NO MORE TRAFFIC</Text>
        ) : (
          flights.map((f) => <Row key={f.callsign} flight={f} onSelect={onSelect} />)
        ))}
    </View>
  );
}

function Row({ flight, onSelect }: { flight: UpcomingFlight; onSelect: Props['onSelect'] }) {
  const arrival = flight.kind === 'arrival';
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && flight.planeId && styles.rowPressed]}
      disabled={!flight.planeId}
      onPress={() => flight.planeId && onSelect(flight.planeId)}
    >
      <Text style={[styles.cell, styles.kind, arrival ? styles.arr : styles.dep]}>
        {arrival ? 'ARR' : 'DEP'}
      </Text>
      <Text style={[styles.cell, styles.callsign]} numberOfLines={1}>
        {flight.callsign}
      </Text>
      <Text style={[styles.cell, styles.where]}>{flight.where}</Text>
      <Text style={[styles.cell, styles.time, flight.in <= SOON && styles.soon]}>
        {clockText(flight.in)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  board: {
    position: 'absolute',
    right: 8,
    top: 52, // under the pause button
    width: 180,
    backgroundColor: PALETTE.ink,
    borderColor: PALETTE.slate,
    borderWidth: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: PALETTE.navy,
  },
  title: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.yellow, letterSpacing: 2 },
  clock: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.mist },
  empty: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.steel, padding: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 3 },
  rowPressed: { backgroundColor: PALETTE.slate },
  cell: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.white },
  kind: { width: 30 },
  arr: { color: PALETTE.green },
  dep: { color: PALETTE.white }, // not cyan: cyan means "selected"
  callsign: { flex: 1 },
  where: { width: 28, color: PALETTE.mist },
  time: { width: 38, textAlign: 'right' },
  soon: { color: PALETTE.yellow },
});
