import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ShiftConfig } from '@/sim/schedule';

import { PALETTE, UI_FONT } from './theme';

type Props = { config: ShiftConfig; onStart: () => void };

/** The few lines a first-time player needs before the shift starts. The clock waits for START. */
export function Briefing({ config, onStart }: Props) {
  const minutes = Math.round(config.length / 60);
  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={styles.title}>LUMPUR TOWER · RUNWAY 14R</Text>
        <Text style={styles.subtitle}>
          SHIFT {config.seed} · {minutes} MIN · {config.arrivals} ARRIVALS · {config.departures}{' '}
          DEPARTURES
        </Text>
        <Text style={styles.line}>
          <Text style={styles.amber}>AMBER</Text> = A PILOT IS WAITING FOR YOU.
        </Text>
        <Text style={styles.line}>TAP THE AIRCRAFT OR ITS STRIP, THEN A COMMAND.</Text>
        <Text style={styles.line}>LAND THEM, PARK THEM AT A GATE, LAUNCH THEM AGAIN.</Text>
        <Text style={styles.line}>ONE AIRCRAFT ON THE RUNWAY AT A TIME. NO COLLISIONS.</Text>
        <Text style={styles.line}>QUICK CLEARANCES = ON TIME = POINTS.</Text>
        <Pressable
          onPress={onStart}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        >
          <Text style={styles.buttonText}>START SHIFT</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 26, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: 440,
    maxWidth: '92%',
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.cyan,
    borderWidth: 2,
    padding: 12,
    gap: 5,
  },
  title: { fontFamily: UI_FONT, fontWeight: 'bold', fontSize: 18, color: PALETTE.cyan },
  subtitle: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.steel, marginBottom: 4 },
  line: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.white },
  amber: { color: PALETTE.amber, fontWeight: 'bold' },
  button: {
    marginTop: 6,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PALETTE.slate,
    borderColor: PALETTE.cyan,
    borderWidth: 2,
  },
  buttonPressed: { backgroundColor: PALETTE.steel },
  buttonText: { fontFamily: UI_FONT, fontWeight: 'bold', color: PALETTE.white },
});
