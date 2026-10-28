import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CAREER, type CareerShift, isOpen, starsOf, totalStars } from '@/sim/career';
import { runwayForWind, windText } from '@/sim/runways';
import { useCareer } from '@/store/career';

import { MapBackdrop } from './MapBackdrop';
import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

/** 2 -> '★★☆' */
export const starText = (stars: number) => '★'.repeat(stars) + '☆'.repeat(3 - stars);

/** The career: every shift as a card, its best stars, and which ones are still locked. */
export function CareerScreen() {
  const router = useRouter();
  const reputation = useCareer((s) => s.reputation);
  const results = useCareer((s) => s.results);
  const progress = { reputation, results };

  return (
    <View style={styles.root}>
      <MapBackdrop />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>CAREER</Text>
          <View style={styles.totals}>
            <Text style={styles.stars}>
              ★ {totalStars(progress)} / {CAREER.length * 3}
            </Text>
            <Text style={styles.reputation}>{reputation} RP</Text>
          </View>
          <View style={styles.buttons}>
            <MenuButton label="UPGRADES" compact onPress={() => router.navigate('/upgrades')} />
            <MenuButton label="BACK" compact onPress={() => router.back()} />
          </View>
        </View>

        <ScrollView horizontal contentContainerStyle={styles.cards}>
          {CAREER.map((shift, i) => (
            <ShiftCard
              key={shift.id}
              shift={shift}
              number={i + 1}
              stars={starsOf(progress, shift.id)}
              played={(results[shift.id]?.played ?? 0) > 0}
              open={isOpen(progress, i)}
              lockedBy={CAREER[i - 1]?.name}
              onPress={() => router.navigate({ pathname: '/game', params: { shift: shift.id } })}
            />
          ))}
        </ScrollView>
        <Text style={styles.hint}>EARN AT LEAST ONE ★ ON A SHIFT TO OPEN THE NEXT ONE</Text>
      </SafeAreaView>
    </View>
  );
}

type CardProps = {
  shift: CareerShift;
  number: number;
  stars: number;
  played: boolean;
  open: boolean;
  lockedBy?: string; // the shift that needs a star first
  onPress: () => void;
};

function ShiftCard({ shift, number, stars, played, open, lockedBy, onPress }: CardProps) {
  const { arrivals, departures, wind } = shift.config;
  return (
    <Pressable
      onPress={onPress}
      disabled={!open}
      style={({ pressed }) => [styles.card, !open && styles.locked, pressed && styles.pressed]}
    >
      <Text style={styles.cardKicker}>
        SHIFT {number} · {shift.clock}
      </Text>
      <Text style={styles.cardTitle}>{shift.name}</Text>
      <Text style={styles.cardAbout}>{shift.about}</Text>
      <Text style={styles.cardTraffic}>
        {arrivals} ARR · {departures} DEP
      </Text>
      <Text style={styles.cardWind}>
        RWY {runwayForWind(wind).name} · WIND {windText(wind)}
      </Text>
      {open ? (
        <Text style={styles.cardStars}>{played ? starText(stars) : 'NOT PLAYED YET'}</Text>
      ) : (
        <Text style={styles.cardLocked}>LOCKED: ★ ON {lockedBy}</Text>
      )}
    </Pressable>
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
    gap: 12,
  },
  title: {
    fontFamily: UI_FONT,
    fontSize: 24,
    fontWeight: 'bold',
    color: PALETTE.white,
    letterSpacing: 4,
  },
  totals: { alignItems: 'center' },
  buttons: { flexDirection: 'row', gap: 8 },
  stars: { fontFamily: UI_FONT, fontSize: 18, fontWeight: 'bold', color: PALETTE.yellow },
  reputation: { fontFamily: UI_FONT, fontSize: 13, color: PALETTE.green, letterSpacing: 2 },
  cards: { gap: 10, paddingVertical: 8, alignItems: 'stretch' },
  card: {
    width: 180,
    padding: 10,
    gap: 6,
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.cyan,
    borderWidth: 2,
  },
  locked: { borderColor: PALETTE.slate, opacity: 0.6 },
  pressed: { backgroundColor: PALETTE.slate },
  cardKicker: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.steel, letterSpacing: 2 },
  cardTitle: { fontFamily: UI_FONT, fontSize: 16, fontWeight: 'bold', color: PALETTE.white },
  cardAbout: {
    fontFamily: UI_FONT,
    fontSize: 12,
    color: PALETTE.mist,
    lineHeight: 17,
    flexGrow: 1,
  },
  cardTraffic: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.cyan },
  cardWind: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.mist },
  cardStars: { fontFamily: UI_FONT, fontSize: 20, color: PALETTE.yellow },
  cardLocked: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.amber },
  hint: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.steel, paddingBottom: 8 },
});
