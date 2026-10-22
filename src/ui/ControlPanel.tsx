import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type CommandType, availableCommands } from '@/sim/aircraft';
import { MINIMUM_FUEL_SECONDS } from '@/sim/constants';
import { getNode } from '@/sim/klia';
import type { World } from '@/sim/world';

import { COMMAND_LABEL, PHASE_LABEL } from './labels';
import { PALETTE, UI_FONT } from './theme';
import { useUiRefresh } from './useUiRefresh';

type Props = {
  world: World;
  selectedId: string | null;
  picking: boolean; // true while waiting for the player to tap a gate
  message: string | null; // last error or hint, e.g. "A3 is occupied by LKS100"
  onCommand: (type: CommandType) => void;
  onCancelPick: () => void;
};

/** Bottom-left panel: the selected aircraft's flight strip and the commands valid right now. */
export function ControlPanel({
  world,
  selectedId,
  picking,
  message,
  onCommand,
  onCancelPick,
}: Props) {
  // `world` is mutated in place, so the React Compiler would cache stale phases and timers
  'use no memo';
  useUiRefresh(250); // phases and timers change 10x a second; 4 refreshes a second is plenty for text

  const plane = selectedId ? world.planes.get(selectedId) : undefined;

  return (
    <View style={styles.panel} pointerEvents="box-none">
      {message && <Text style={styles.message}>{message}</Text>}

      {!plane ? (
        <Text style={styles.hint}>TAP AN AIRCRAFT</Text>
      ) : (
        <>
          <View style={styles.strip}>
            <Text style={styles.callsign}>{plane.ac.callsign}</Text>
            <Text style={styles.phase}>{PHASE_LABEL[plane.ac.phase]}</Text>
            {plane.ac.gate && <Text style={styles.detail}>{getNode(plane.ac.gate).name}</Text>}
            {timerText(plane.ac.phase, plane.ac.fuelLeft, plane.ac.turnaroundLeft)}
            {plane.waitingFor && <Text style={styles.detail}>WAIT {plane.waitingFor}</Text>}
          </View>

          <View style={styles.buttons}>
            {picking ? (
              <Button label="CANCEL" onPress={onCancelPick} />
            ) : (
              availableCommands(plane.ac).map((c) => (
                <Button
                  key={c.type}
                  label={COMMAND_LABEL[c.type]}
                  disabled={!c.enabled}
                  onPress={() => onCommand(c.type)}
                />
              ))
            )}
          </View>
        </>
      )}
    </View>
  );
}

function timerText(phase: string, fuel: number, turnaround: number) {
  if (phase === 'approaching' || phase === 'holding' || phase === 'goAround') {
    const low = fuel < MINIMUM_FUEL_SECONDS;
    return <Text style={[styles.detail, low && styles.warning]}>FUEL {Math.ceil(fuel)}s</Text>;
  }
  if (phase === 'atGate' && turnaround > 0) {
    return <Text style={styles.detail}>TURN {Math.ceil(turnaround)}s</Text>;
  }
  return null;
}

function Button({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.buttonPressed,
        disabled && styles.buttonDisabled,
      ]}
    >
      <Text style={[styles.buttonText, disabled && styles.buttonTextDisabled]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 8, bottom: 8, maxWidth: 420, gap: 6 },
  message: {
    fontFamily: UI_FONT,
    color: PALETTE.amber,
    backgroundColor: PALETTE.ink,
    padding: 4,
    alignSelf: 'flex-start',
  },
  hint: {
    fontFamily: UI_FONT,
    color: PALETTE.mist,
    backgroundColor: PALETTE.ink,
    padding: 4,
    alignSelf: 'flex-start',
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PALETTE.navy,
    borderColor: PALETTE.cyan,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  callsign: { fontFamily: UI_FONT, color: PALETTE.white, fontWeight: 'bold', fontSize: 16 },
  phase: { fontFamily: UI_FONT, color: PALETTE.cyan },
  detail: { fontFamily: UI_FONT, color: PALETTE.mist },
  warning: { color: PALETTE.amber },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  button: {
    minHeight: 44, // big enough for a thumb
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: PALETTE.slate,
    borderColor: PALETTE.steel,
    borderWidth: 2,
  },
  buttonPressed: { backgroundColor: PALETTE.steel },
  buttonDisabled: { backgroundColor: PALETTE.navy, borderColor: PALETTE.slate },
  buttonText: { fontFamily: UI_FONT, color: PALETTE.white },
  buttonTextDisabled: { color: PALETTE.steel },
});
