import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

/** The ‖ button, top-right of the game screen. */
export function PauseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel="Pause"
      style={({ pressed }) => [styles.pauseButton, pressed && styles.pauseButtonPressed]}
    >
      <View style={styles.bar} />
      <View style={styles.bar} />
    </Pressable>
  );
}

type Props = {
  timeLeft: string; // shift clock, e.g. "7:32"
  onResume: () => void;
  onRestart: () => void;
};

/** Covers the game while paused: nothing moves and the map can't be tapped underneath. */
export function PauseMenu({ timeLeft, onResume, onRestart }: Props) {
  return (
    <View style={styles.overlay}>
      <Text style={styles.title}>PAUSED</Text>
      <Text style={styles.detail}>SHIFT {timeLeft} LEFT</Text>
      <View style={styles.buttons}>
        <MenuButton label="RESUME" primary onPress={onResume} />
        <MenuButton label="RESTART SHIFT" onPress={onRestart} />
        <MenuButton label="QUIT TO TITLE" onPress={() => router.navigate('/')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pauseButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 44,
    height: 36,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PALETTE.ink,
    borderColor: PALETTE.steel,
    borderWidth: 2,
  },
  pauseButtonPressed: { backgroundColor: PALETTE.slate },
  bar: { width: 5, height: 14, backgroundColor: PALETTE.white },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(11, 14, 26, 0.82)', // Night ink, see-through
  },
  title: {
    fontFamily: UI_FONT,
    fontSize: 32,
    fontWeight: 'bold',
    color: PALETTE.white,
    letterSpacing: 6,
  },
  detail: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.mist, letterSpacing: 2 },
  buttons: { marginTop: 16, gap: 10 },
});
