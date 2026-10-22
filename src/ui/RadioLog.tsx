import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type RadioCall, isWaitingForYou } from '@/sim/radio';
import type { World } from '@/sim/world';

import { PALETTE, UI_FONT } from './theme';
import { useUiRefresh } from './useUiRefresh';

const LINES = 5; // how many calls to show

type Props = {
  world: World;
  onSelect: (planeId: string) => void; // tap a call to select that aircraft
};

/** Top-left radio log: the last few calls. Amber = a pilot still waiting for you. */
export function RadioLog({ world, onSelect }: Props) {
  // `world` is mutated in place, so the React Compiler would cache the first (empty) render forever
  'use no memo';
  useUiRefresh(250);

  const calls = world.radio.slice(-LINES);
  const waiting = openRequests(world);

  return (
    <View style={styles.log} pointerEvents="box-none">
      {calls.map((call) => (
        <Pressable key={`${call.time}-${call.text}`} onPress={() => onSelect(call.planeId)}>
          <Text style={[styles.line, lineColour(call, waiting)]} numberOfLines={2}>
            {call.text}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The latest request of each plane that is still waiting for the player. */
function openRequests(world: World): Set<RadioCall> {
  const open = new Set<RadioCall>();
  const seen = new Set<string>();
  for (let i = world.radio.length - 1; i >= 0; i--) {
    const call = world.radio[i];
    if (!call.request || seen.has(call.planeId)) continue;
    seen.add(call.planeId);
    const plane = world.planes.get(call.planeId);
    if (plane && isWaitingForYou(plane)) open.add(call);
  }
  return open;
}

function lineColour(call: RadioCall, waiting: Set<RadioCall>) {
  if (call.speaker === 'atc') return styles.atc;
  return waiting.has(call) ? styles.request : styles.pilot;
}

const styles = StyleSheet.create({
  log: { position: 'absolute', top: 8, left: 8, maxWidth: '60%', gap: 2 },
  line: {
    fontFamily: UI_FONT,
    fontSize: 12,
    paddingHorizontal: 4,
    paddingVertical: 2,
    backgroundColor: PALETTE.ink,
    alignSelf: 'flex-start',
  },
  atc: { color: PALETTE.cyan }, // you
  pilot: { color: PALETTE.white }, // read-backs and answered calls
  request: { color: PALETTE.amber }, // still waiting for you
});
