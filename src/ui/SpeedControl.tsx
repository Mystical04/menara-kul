import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Speed } from '@/render/gameClock';

import { PALETTE, UI_FONT } from './theme';

const OPTIONS: { speed: Speed; label: string }[] = [
  { speed: 0, label: 'II' },
  { speed: 1, label: '1x' },
  { speed: 2, label: '2x' },
];

type Props = { speed: Speed; onChange: (speed: Speed) => void };

/** Pause / normal / double speed, as three buttons; the active one is lit. */
export function SpeedControl({ speed, onChange }: Props) {
  return (
    <View style={styles.row}>
      {OPTIONS.map((o) => (
        <Pressable
          key={o.speed}
          onPress={() => onChange(o.speed)}
          style={[styles.button, o.speed === speed && styles.active]}
        >
          <Text style={[styles.text, o.speed === speed && styles.activeText]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  button: {
    flex: 1,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PALETTE.ink,
    borderColor: PALETTE.slate,
    borderWidth: 2,
  },
  active: { borderColor: PALETTE.cyan, backgroundColor: PALETTE.navy },
  text: { fontFamily: UI_FONT, fontWeight: 'bold', color: PALETTE.steel },
  activeText: { color: PALETTE.cyan },
});
