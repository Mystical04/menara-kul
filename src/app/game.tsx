import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MapView } from '@/render/MapView';
import { FIRST_SHIFT } from '@/sim/schedule';

export default function Game() {
  // a new `key` makes React throw the old MapView away and build a fresh one: a new shift
  const [run, setRun] = useState({ seed: FIRST_SHIFT.seed, attempt: 0 });

  return (
    <View style={styles.container}>
      <MapView
        key={`${run.seed}-${run.attempt}`}
        config={{ ...FIRST_SHIFT, seed: run.seed }}
        onRetry={() => setRun((r) => ({ ...r, attempt: r.attempt + 1 }))}
        onNext={() => setRun((r) => ({ seed: r.seed + 1, attempt: 0 }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0E1A' },
});
