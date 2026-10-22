import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { ShiftScore } from '@/sim/score';

import { PALETTE, UI_FONT } from './theme';

type Props = {
  score: ShiftScore;
  onRetry: () => void; // the same shift again
  onNext: () => void; // a new schedule
};

/** End-of-shift screen: stars, score and what earned or cost the points. */
export function ShiftReport({ score, onRetry, onNext }: Props) {
  const title = score.collision ? 'SHIFT OVER: COLLISION' : 'SHIFT COMPLETE';
  const stars = '★'.repeat(score.stars) + '☆'.repeat(3 - score.stars);

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={[styles.title, score.collision && styles.titleBad]}>{title}</Text>
        <Text style={styles.stars}>{stars}</Text>
        <Text style={styles.points}>
          {score.points} / {score.best}
        </Text>

        <ScrollView style={styles.lines}>
          {score.lines
            .filter((line) => line.count > 0)
            .map((line) => (
              <View key={line.label} style={styles.row}>
                <Text style={styles.label}>
                  {line.label.toUpperCase()} x{line.count}
                </Text>
                <Text style={[styles.value, line.points < 0 && styles.negative]}>
                  {line.points > 0 ? '+' : ''}
                  {line.points}
                </Text>
              </View>
            ))}
          <Text style={styles.note}>ON TIME {Math.round(score.onTimeRate * 100)}%</Text>
          {score.handedOver > 0 && (
            <Text style={styles.note}>{score.handedOver} HANDED OVER TO THE NEXT SHIFT</Text>
          )}
        </ScrollView>

        <View style={styles.buttons}>
          <Button label="TRY AGAIN" onPress={onRetry} />
          <Button label="NEXT SHIFT" onPress={onNext} />
        </View>
      </View>
    </View>
  );
}

function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 26, 0.85)', // ink, mostly opaque: the frozen map shows through
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: 360,
    maxWidth: '90%',
    maxHeight: '92%',
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.cyan,
    borderWidth: 2,
    padding: 12,
    gap: 6,
  },
  title: { fontFamily: UI_FONT, fontWeight: 'bold', fontSize: 18, color: PALETTE.cyan },
  titleBad: { color: PALETTE.red },
  stars: { fontFamily: UI_FONT, fontSize: 28, color: PALETTE.yellow },
  points: { fontFamily: UI_FONT, fontSize: 16, color: PALETTE.white },
  lines: { flexGrow: 0 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 1 },
  label: { fontFamily: UI_FONT, color: PALETTE.mist },
  value: { fontFamily: UI_FONT, color: PALETTE.green },
  negative: { color: PALETTE.red },
  note: { fontFamily: UI_FONT, color: PALETTE.mist, marginTop: 4 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 4 },
  button: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PALETTE.slate,
    borderColor: PALETTE.steel,
    borderWidth: 2,
  },
  buttonPressed: { backgroundColor: PALETTE.steel },
  buttonText: { fontFamily: UI_FONT, color: PALETTE.white },
});
