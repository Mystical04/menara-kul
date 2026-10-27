import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { planesInConflict } from '@/sim/conflicts';
import type { Plane, World } from '@/sim/world';

import { PHASE_LABEL } from './labels';
import { type Level, delayBadge, needsYou, stripBoard, stripStatus } from './strips';
import { PALETTE, UI_FONT } from './theme';
import { useUiRefresh } from './useUiRefresh';

type Props = {
  world: World;
  selectedId: string | null;
  onSelect: (planeId: string) => void; // tap a strip to select that aircraft
};

/** Right-hand strip board: every aircraft, grouped in bays, the ones that need you on top. */
export function StripBoard({ world, selectedId, onSelect }: Props) {
  // `world` is mutated in place, so the React Compiler would cache stale strips
  'use no memo';
  useUiRefresh(250);

  const conflicts = planesInConflict(world);

  return (
    <ScrollView style={styles.board} contentContainerStyle={styles.content}>
      {stripBoard(world)
        .filter(({ planes }) => planes.length > 0)
        .map(({ bay, planes }) => (
          <View key={bay} style={styles.bay}>
            <Text style={styles.bayTitle}>{bay}</Text>
            {planes.map((plane) => (
              <Strip
                key={plane.ac.id}
                plane={plane}
                selected={plane.ac.id === selectedId}
                conflict={conflicts.has(plane.ac.id)}
                onPress={() => onSelect(plane.ac.id)}
              />
            ))}
          </View>
        ))}
    </ScrollView>
  );
}

type StripProps = { plane: Plane; selected: boolean; conflict: boolean; onPress: () => void };

function Strip({ plane, selected, conflict, onPress }: StripProps) {
  const status = stripStatus(plane);
  const delay = delayBadge(plane);
  // the coloured edge says what matters most: conflict > selected > needs you
  const edge = conflict
    ? PALETTE.red
    : selected
      ? PALETTE.cyan
      : needsYou(plane)
        ? PALETTE.amber
        : PALETTE.slate;

  return (
    <Pressable
      onPress={onPress}
      style={[styles.strip, { borderLeftColor: edge }, selected && styles.selected]}
    >
      <View style={styles.row}>
        <Text style={styles.callsign}>{plane.ac.callsign}</Text>
        {delay && <Text style={[styles.small, levelStyle(delay.level)]}>{delay.text}</Text>}
      </View>
      <View style={styles.row}>
        <Text style={styles.phase}>{PHASE_LABEL[plane.ac.phase]}</Text>
        <Text style={[styles.small, levelStyle(status.level)]}>{status.text}</Text>
      </View>
    </Pressable>
  );
}

const levelStyle = (level: Level) =>
  level === 'bad' ? styles.bad : level === 'warn' ? styles.warn : undefined;

const styles = StyleSheet.create({
  board: { flex: 1 },
  content: { gap: 6 },
  bay: { gap: 3 },
  bayTitle: { fontFamily: UI_FONT, fontSize: 10, color: PALETTE.steel },
  strip: {
    backgroundColor: PALETTE.navy,
    borderLeftWidth: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    minHeight: 40, // two lines, and a decent tap target
  },
  selected: { backgroundColor: PALETTE.slate },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 },
  callsign: { fontFamily: UI_FONT, fontSize: 13, fontWeight: 'bold', color: PALETTE.white },
  phase: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.cyan },
  small: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.mist },
  warn: { color: PALETTE.amber },
  bad: { color: PALETTE.red },
});
