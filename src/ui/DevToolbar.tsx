import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PALETTE, UI_FONT } from './theme';

type Props = {
  debug: boolean;
  onToggleDebug: () => void;
};

/** Development builds only: the taxi-graph overlay switch, left of the pause button. */
export function DevToolbar({ debug, onToggleDebug }: Props) {
  return (
    <View style={styles.bar}>
      <Toggle label="GRAPH" on={debug} onPress={onToggleDebug} />
    </View>
  );
}

function Toggle({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.toggle, on && styles.toggleOn]}>
      <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 8, right: 60, flexDirection: 'row', gap: 6 },
  toggle: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 10,
    backgroundColor: PALETTE.ink,
    borderColor: PALETTE.steel,
    borderWidth: 2,
  },
  toggleOn: { borderColor: PALETTE.yellow },
  text: { fontFamily: UI_FONT, color: PALETTE.steel },
  textOn: { color: PALETTE.yellow },
});
