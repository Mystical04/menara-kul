import { Pressable, StyleSheet, Text } from 'react-native';

import { PALETTE, UI_FONT } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  primary?: boolean; // the main action on a screen: filled cyan
  compact?: boolean; // narrower, for a header with more than one button
};

/** A big menu button in the same blocky style as the in-game command buttons. */
export function MenuButton({ label, onPress, primary, compact }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && styles.primary,
        compact && styles.compact,
        pressed && (primary ? styles.primaryPressed : styles.pressed),
      ]}
    >
      <Text style={[styles.text, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    minWidth: 220,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: PALETTE.slate,
    borderColor: PALETTE.steel,
    borderWidth: 2,
  },
  compact: { minWidth: 120 },
  pressed: { backgroundColor: PALETTE.steel },
  primary: { backgroundColor: PALETTE.cyan, borderColor: PALETTE.white },
  primaryPressed: { backgroundColor: PALETTE.mist },
  text: { fontFamily: UI_FONT, fontSize: 16, color: PALETTE.white, letterSpacing: 2 },
  primaryText: { color: PALETTE.ink, fontWeight: 'bold' },
});
