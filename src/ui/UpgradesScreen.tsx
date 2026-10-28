import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { totalStars } from '@/sim/career';
import { UPGRADES, type Upgrade, canBuy } from '@/sim/upgrades';
import { useCareer } from '@/store/career';

import { MapBackdrop } from './MapBackdrop';
import { MenuButton } from './MenuButton';
import { PALETTE, UI_FONT } from './theme';

/** The shop between shifts: spend RP (and show enough stars) on upgrades and new areas. */
export function UpgradesScreen() {
  const router = useRouter();
  const reputation = useCareer((s) => s.reputation);
  const results = useCareer((s) => s.results);
  const owned = useCareer((s) => s.owned);
  const buy = useCareer((s) => s.buyUpgrade);
  const progress = { reputation, results, owned };

  return (
    <View style={styles.root}>
      <MapBackdrop />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>UPGRADES</Text>
          <View style={styles.totals}>
            <Text style={styles.reputation}>{reputation} RP</Text>
            <Text style={styles.stars}>★ {totalStars(progress)}</Text>
          </View>
          <MenuButton label="BACK" onPress={() => router.back()} />
        </View>

        <ScrollView horizontal contentContainerStyle={styles.cards}>
          {UPGRADES.map((upgrade) => {
            const check = canBuy(progress, upgrade);
            return (
              <UpgradeCard
                key={upgrade.id}
                upgrade={upgrade}
                owned={owned.includes(upgrade.id)}
                blockedBy={check.ok ? null : check.reason}
                onBuy={() => buy(upgrade.id)}
              />
            );
          })}
        </ScrollView>
        <Text style={styles.hint}>
          UPGRADES COUNT FROM THE NEXT SHIFT. NEW AREAS BRING MORE TRAFFIC WITH THEM.
        </Text>
      </SafeAreaView>
    </View>
  );
}

type CardProps = {
  upgrade: Upgrade;
  owned: boolean;
  blockedBy: string | null; // why it can't be bought, or null if it can
  onBuy: () => void;
};

function UpgradeCard({ upgrade, owned, blockedBy, onBuy }: CardProps) {
  const cost = upgrade.stars > 0 ? `${upgrade.rp} RP · ${upgrade.stars}★` : `${upgrade.rp} RP`;
  return (
    <View style={[styles.card, owned && styles.ownedCard]}>
      <Text style={styles.cardTitle}>{upgrade.name}</Text>
      <Text style={styles.cardAbout}>{upgrade.about}</Text>
      <Text style={styles.cardCost}>{cost}</Text>
      {owned ? (
        <Text style={styles.owned}>OWNED</Text>
      ) : blockedBy ? (
        <Text style={styles.blocked}>{blockedBy}</Text>
      ) : (
        <Pressable
          onPress={onBuy}
          style={({ pressed }) => [styles.buy, pressed && styles.buyPressed]}
        >
          <Text style={styles.buyText}>BUY</Text>
        </Pressable>
      )}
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
  reputation: { fontFamily: UI_FONT, fontSize: 18, fontWeight: 'bold', color: PALETTE.green },
  stars: { fontFamily: UI_FONT, fontSize: 13, color: PALETTE.yellow, letterSpacing: 2 },
  cards: { gap: 10, paddingVertical: 8, alignItems: 'stretch' },
  card: {
    width: 200,
    padding: 10,
    gap: 6,
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.cyan,
    borderWidth: 2,
  },
  ownedCard: { borderColor: PALETTE.green },
  cardTitle: { fontFamily: UI_FONT, fontSize: 15, fontWeight: 'bold', color: PALETTE.white },
  cardAbout: {
    fontFamily: UI_FONT,
    fontSize: 12,
    color: PALETTE.mist,
    lineHeight: 17,
    flexGrow: 1,
  },
  cardCost: { fontFamily: UI_FONT, fontSize: 13, color: PALETTE.yellow },
  owned: { fontFamily: UI_FONT, fontWeight: 'bold', color: PALETTE.green, minHeight: 40 },
  blocked: { fontFamily: UI_FONT, fontSize: 12, color: PALETTE.amber, minHeight: 40 },
  buy: {
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PALETTE.cyan,
    borderColor: PALETTE.white,
    borderWidth: 2,
  },
  buyPressed: { backgroundColor: PALETTE.mist },
  buyText: { fontFamily: UI_FONT, fontWeight: 'bold', color: PALETTE.ink, letterSpacing: 2 },
  hint: { fontFamily: UI_FONT, fontSize: 11, color: PALETTE.steel, paddingBottom: 8 },
});
