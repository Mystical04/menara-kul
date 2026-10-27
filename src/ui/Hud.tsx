import { StyleSheet, Text, View } from 'react-native';

import { scoreShift } from '@/sim/score';
import type { Shift } from '@/sim/shift';

import { formatClock } from './strips';
import { PALETTE, UI_FONT } from './theme';
import { useUiRefresh } from './useUiRefresh';

const LAST_MINUTE = 60; // the clock turns amber for the last minute

/** Shift clock (time left) and the live score. */
export function Hud({ shift }: { shift: Shift }) {
  // `shift.world` is mutated in place, so the React Compiler would cache stale numbers
  'use no memo';
  useUiRefresh(250);

  const left = shift.config.length - shift.world.time;
  const { points } = scoreShift(shift.world, shift.schedule);

  return (
    <View style={styles.hud}>
      <View>
        <Text style={styles.caption}>SHIFT</Text>
        <Text style={[styles.clock, left <= LAST_MINUTE && styles.clockLate]}>
          {formatClock(left)}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.caption}>SCORE</Text>
        <Text style={[styles.score, points < 0 && styles.negative]}>{points}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: PALETTE.ink,
    borderColor: PALETTE.slate,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  right: { alignItems: 'flex-end' },
  caption: { fontFamily: UI_FONT, fontSize: 10, color: PALETTE.steel },
  clock: { fontFamily: UI_FONT, fontSize: 20, fontWeight: 'bold', color: PALETTE.white },
  clockLate: { color: PALETTE.amber },
  score: { fontFamily: UI_FONT, fontSize: 20, fontWeight: 'bold', color: PALETTE.green },
  negative: { color: PALETTE.red },
});
