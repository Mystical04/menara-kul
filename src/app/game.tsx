import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MapView } from '@/render/MapView';
import { careerShift } from '@/sim/career';
import { airportWith } from '@/sim/upgrades';
import { useCareer } from '@/store/career';

export default function Game() {
  const router = useRouter();
  const { shift: shiftId } = useLocalSearchParams<{ shift?: string }>(); // from the career screen
  const entry = careerShift(shiftId);
  const finishShift = useCareer((s) => s.finishShift);
  const owned = useCareer((s) => s.owned);
  // a new `key` makes React throw the old MapView away and build a fresh one: the shift again
  const [attempt, setAttempt] = useState(0);

  return (
    <View style={styles.container}>
      <MapView
        key={`${entry.id}-${attempt}`}
        config={entry.config}
        airport={airportWith(owned)} // the upgrades bought so far
        title={`${entry.name} · ${entry.clock}`}
        onFinished={(score) => finishShift(entry.id, score)}
        onRetry={() => setAttempt((a) => a + 1)}
        onNext={() => router.back()} // back to the career screen
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0E1A' },
});
