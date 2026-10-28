import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/store/settings';

import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

/**
 * The ☰ button that opens the menu (the game screen decides where it goes).
 * Pausing alone is the speed control's job; this is for Restart and Quit.
 */
export function GameMenuButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel="Menu"
      style={({ pressed }) => [styles.menuButton, pressed && styles.menuButtonPressed]}
    >
      <View style={styles.bar} />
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

/** Covers the game while open: nothing moves and the map can't be tapped underneath. */
export function PauseMenu({ timeLeft, onResume, onRestart }: Props) {
  const router = useRouter();
  const radioVoice = useSettings((s) => s.radioVoice);
  const setRadioVoice = useSettings((s) => s.setRadioVoice);
  return (
    <View style={styles.overlay}>
      <Text style={styles.title}>PAUSED</Text>
      <Text style={styles.detail}>SHIFT {timeLeft} LEFT</Text>
      <View style={styles.buttons}>
        <MenuButton label="RESUME" primary onPress={onResume} />
        <MenuButton
          label={`RADIO VOICE: ${radioVoice ? 'ON' : 'OFF'}`}
          onPress={() => setRadioVoice(!radioVoice)}
        />
        <MenuButton label="RESTART SHIFT" onPress={onRestart} />
        <MenuButton label="QUIT TO TITLE" onPress={() => router.navigate('/')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  menuButton: {
    width: 44,
    height: 40, // same height as the speed buttons
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
    backgroundColor: PALETTE.ink,
    borderColor: PALETTE.steel,
    borderWidth: 2,
  },
  menuButtonPressed: { backgroundColor: PALETTE.slate },
  bar: { width: 18, height: 3, backgroundColor: PALETTE.white },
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
