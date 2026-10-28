import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { totalStars } from '@/sim/career';
import { useCareer } from '@/store/career';
import { useSettings } from '@/store/settings';

import { MapBackdrop } from './MapBackdrop';
import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

/** Settings: the radio voice, and starting the career over. Both are saved on the phone. */
export function SettingsScreen() {
  const router = useRouter();
  const radioVoice = useSettings((s) => s.radioVoice);
  const setRadioVoice = useSettings((s) => s.setRadioVoice);
  const reputation = useCareer((s) => s.reputation);
  const results = useCareer((s) => s.results);
  const owned = useCareer((s) => s.owned);
  const resetCareer = useCareer((s) => s.resetCareer);
  const [confirming, setConfirming] = useState(false); // RESET pressed once: ERASE or KEEP next

  return (
    <View style={styles.root}>
      <MapBackdrop />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>SETTINGS</Text>
          <MenuButton label="BACK" compact onPress={() => router.back()} />
        </View>

        <View style={styles.rows}>
          <SettingRow title="RADIO VOICE" about="Read the radio calls out loud during a shift.">
            <MenuButton
              label={radioVoice ? 'ON' : 'OFF'}
              compact
              primary={radioVoice}
              onPress={() => setRadioVoice(!radioVoice)}
            />
          </SettingRow>

          <SettingRow
            title="RESET CAREER"
            about={
              confirming
                ? `Erase ★ ${totalStars({ results })}, ${reputation} RP and ${owned.length} upgrades? This can't be undone.`
                : 'Start the career again from the first shift.'
            }
          >
            {confirming ? (
              <View style={styles.pair}>
                <MenuButton
                  label="ERASE"
                  compact
                  onPress={() => {
                    resetCareer();
                    setConfirming(false);
                  }}
                />
                <MenuButton label="KEEP" compact primary onPress={() => setConfirming(false)} />
              </View>
            ) : (
              <MenuButton label="RESET" compact onPress={() => setConfirming(true)} />
            )}
          </SettingRow>
        </View>

        <Text style={styles.hint}>
          YOUR CAREER IS SAVED ON THIS PHONE AFTER EVERY SHIFT AND EVERY PURCHASE.
        </Text>
      </SafeAreaView>
    </View>
  );
}

type RowProps = { title: string; about: string; children: ReactNode };

function SettingRow({ title, about, children }: RowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowAbout}>{about}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PALETTE.ink },
  safe: { flex: 1, paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  title: {
    fontFamily: UI_FONT,
    fontSize: 24,
    fontWeight: 'bold',
    color: PALETTE.white,
    letterSpacing: 4,
  },
  rows: { flex: 1, gap: 10, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.slate,
    borderWidth: 2,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: UI_FONT, fontSize: 15, fontWeight: 'bold', color: PALETTE.white },
  rowAbout: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.mist },
  pair: { flexDirection: 'row', gap: 8 },
  hint: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.steel, paddingBottom: 8 },
});
