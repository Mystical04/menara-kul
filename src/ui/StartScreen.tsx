import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FIRST_SHIFT } from '@/sim/schedule';

import { MapBackdrop } from './MapBackdrop';
import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

/** Title screen: what the game is, the shift you're about to work, and the way in. */
export function StartScreen() {
  const router = useRouter();
  const minutes = Math.round(FIRST_SHIFT.length / 60);

  return (
    <View style={styles.root}>
      <MapBackdrop />
      <SafeAreaView style={styles.content}>
        <Text style={styles.kicker}>KLIA · KUALA LUMPUR</Text>
        <Text style={styles.title}>MENARA KUL</Text>
        <Text style={styles.tagline}>AIR TRAFFIC CONTROL</Text>

        <View style={styles.shift}>
          <Text style={styles.shiftTitle}>FIRST SHIFT</Text>
          <Text style={styles.shiftDetail}>
            {minutes} MIN · {FIRST_SHIFT.arrivals} ARRIVALS · {FIRST_SHIFT.departures} DEPARTURES
          </Text>
        </View>

        <View style={styles.buttons}>
          <MenuButton label="START SHIFT" primary onPress={() => router.navigate('/game')} />
          <MenuButton label="HOW TO PLAY" onPress={() => router.navigate('/how-to-play')} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PALETTE.ink },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  kicker: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.mist, letterSpacing: 4 },
  title: {
    fontFamily: UI_FONT,
    fontSize: 48,
    fontWeight: 'bold',
    color: PALETTE.white,
    letterSpacing: 6,
  },
  tagline: { fontFamily: UI_FONT, fontSize: 14, color: PALETTE.cyan, letterSpacing: 6 },
  shift: {
    marginTop: 18,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.slate,
    borderWidth: 2,
  },
  shiftTitle: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.yellow, letterSpacing: 3 },
  shiftDetail: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.white, marginTop: 2 },
  buttons: { marginTop: 18, flexDirection: 'row', gap: 12 },
});
