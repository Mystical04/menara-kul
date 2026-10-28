import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MapBackdrop } from './MapBackdrop';
import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

type Section = { title: string; lines: string[] };

const SECTIONS: Section[] = [
  {
    title: 'YOUR JOB',
    lines: [
      'You are the tower at KLIA. Land every arrival, park it at a gate, and get every departure into the air before the shift ends. Safely.',
    ],
  },
  {
    title: 'CONTROLS',
    lines: [
      'Tap an aircraft to select it, then tap a command at the bottom.',
      'Drag to move the map. Pinch to zoom.',
      'Tap a line in the radio log to select that aircraft.',
    ],
  },
  {
    title: 'ARRIVALS',
    lines: [
      'LAND, then once it is off the runway: TAXI TO GATE and tap a highlighted gate.',
      'No landing clearance? It holds and circles. Leave it too long and it runs out of fuel and diverts.',
    ],
  },
  {
    title: 'DEPARTURES',
    lines: [
      'When the turnaround ends: PUSH BACK. It taxis to holding point C1 by itself.',
      'Then LINE UP, and TAKE OFF when the runway is yours.',
      'HOLD POSITION and CONTINUE stop and restart a taxiing aircraft.',
    ],
  },
  {
    title: 'RULES',
    lines: [
      'One aircraft on the runway at a time. A pilot on short final goes around if it is not clear.',
      'Too close in the air sets off TCAS and costs points. A collision on the ground ends the shift.',
    ],
  },
];

const COLOURS = [
  { colour: PALETTE.cyan, text: 'SELECTED: its route and its gate sign are cyan too' },
  { colour: PALETTE.amber, text: 'NEEDS YOU: a blinking ! and an amber radio call' },
  { colour: PALETTE.red, text: 'CONFLICT: two aircraft too close' },
];

/** One screen of rules, in the order a new controller meets them. */
export function HowToPlay() {
  const router = useRouter();
  return (
    <View style={styles.root}>
      <MapBackdrop />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>HOW TO PLAY</Text>
          <MenuButton label="BACK" onPress={() => router.back()} />
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          {SECTIONS.map((s) => (
            <View key={s.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{s.title}</Text>
              {s.lines.map((line) => (
                <Text key={line} style={styles.line}>
                  {line}
                </Text>
              ))}
            </View>
          ))}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>COLOURS</Text>
            {COLOURS.map(({ colour, text }) => (
              <View key={text} style={styles.legendRow}>
                <View style={[styles.swatch, { backgroundColor: colour }]} />
                <Text style={styles.line}>{text}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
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
  body: { paddingBottom: 24, gap: 14, maxWidth: 760 },
  section: { gap: 4 },
  sectionTitle: { fontFamily: UI_FONT, fontSize: 13, color: PALETTE.yellow, letterSpacing: 3 },
  line: { fontFamily: UI_FONT, fontSize: 13, color: PALETTE.white, lineHeight: 19, flexShrink: 1 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12 },
});
