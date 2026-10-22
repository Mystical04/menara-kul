import {
  Canvas,
  Fill,
  FilterMode,
  Group,
  Image,
  MipmapMode,
  Picture,
  createPicture,
  useImage,
} from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import { type Command, type CommandType } from '@/sim/aircraft';
import type { ShiftConfig } from '@/sim/schedule';
import { scoreShift } from '@/sim/score';
import { freeGates, planeAt, standAt } from '@/sim/select';
import { createShift } from '@/sim/shift';
import { clockText } from '@/sim/upcoming';
import { giveCommand, tick } from '@/sim/world';
import { ControlPanel } from '@/ui/ControlPanel';
import { DevToolbar } from '@/ui/DevToolbar';
import { PauseButton, PauseMenu } from '@/ui/PauseMenu';
import { RadioLog } from '@/ui/RadioLog';
import { ScheduleBoard } from '@/ui/ScheduleBoard';
import { ShiftReport } from '@/ui/ShiftReport';
import { useRadioVoice } from '@/ui/useRadioVoice';

import { MAP_HEIGHT, MAP_WIDTH, NORMAL, OVERVIEW } from './camera';
import { DebugOverlay } from './DebugOverlay';
import { drawPlanes } from './drawPlanes';
import { LockBadge } from './LockBadge';
import { LOCK_BADGES } from './lockBadges';
import { useCamera } from './useCamera';
import { useGameLoop } from './useGameLoop';

const EMPTY_PICTURE = createPicture(() => {});
const TOUCH_RADIUS = 16; // virtual px at Normal zoom = a 32 x 32 touch target (~9 mm)
const MESSAGE_SECONDS = 3;

// Where the camera starts: final approach fix, gates A3–A13 and runway exits C7/C8 all in view
const START_FOCUS = { x: 520, y: 240 };

type Props = {
  config: ShiftConfig; // which shift to play
  onRetry: () => void; // end-of-shift buttons (Retry is also the pause menu's Restart)
  onNext: () => void;
};

const CRASH_PAUSE_MS = 2000; // after a collision, let the player see it before the report

export function MapView({ config, onRetry, onNext }: Props) {
  const { width, height } = useWindowDimensions();
  const { camera, mapTransform, gesture: cameraGesture } = useCamera(width, height, START_FOCUS);

  const [showDebug, setShowDebug] = useState(false);
  const [paused, setPaused] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false); // waiting for the player to tap a gate
  const [message, setMessage] = useState<string | null>(null);

  // the shift: created once (lazy initial state), lives as long as this screen
  const [shift] = useState(() => createShift(config));
  const [over, setOver] = useState(false); // time is up, or a collision
  const [showReport, setShowReport] = useState(false);
  // read radio calls out loud (silent while paused, and once the shift is over)
  useRadioVoice(shift.world, !paused && !over);
  // the planes as one picture; updated every frame WITHOUT re-rendering React
  const planes = useSharedValue(EMPTY_PICTURE);
  const map = useImage(require('../../assets/map/klia-map-mvp.png'));
  useGameLoop({
    paused,
    onTick: () => {
      if (shift.isOver()) {
        setOver(true); // the world stays frozen as it was at the end
        return;
      }
      tick(shift.world);
      shift.step(); // spawns arrivals that are due
    },
    onFrame: (alpha) =>
      planes.set(
        drawPlanes(shift.world, alpha, {
          selectedId,
          gates: picking ? freeGates(shift.world) : null,
          labels: camera.level.get() !== OVERVIEW,
        }),
      ),
  });

  // leaving the app (home button, a call, another app) pauses the shift
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setPaused(true);
    });
    return () => sub.remove();
  }, []);

  // Android back button: opens the pause menu (or closes it) instead of quitting mid-shift
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPaused((p) => !p);
      return true; // handled: don't leave the screen
    });
    return () => sub.remove();
  }, []);

  // the end-of-shift report: straight away when time is up, a moment later after a collision
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => setShowReport(true), shift.world.collision ? CRASH_PAUSE_MS : 0);
    return () => clearTimeout(id);
  }, [over, shift]);

  // hints and errors disappear after a few seconds
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(null), MESSAGE_SECONDS * 1000);
    return () => clearTimeout(id);
  }, [message]);

  /** A tap on the map: pick a gate (while picking) or select the plane under the finger. */
  function handleTap(screenX: number, screenY: number) {
    const scale = camera.scales[camera.level.get()];
    const mapX = camera.x.get() + (screenX * camera.pixelRatio) / scale;
    const mapY = camera.y.get() + (screenY * camera.pixelRatio) / scale;
    const radius = (TOUCH_RADIUS * camera.scales[NORMAL]) / scale; // same finger size at every zoom

    if (picking && selectedId) {
      const stand = standAt(freeGates(shift.world), mapX, mapY, radius);
      if (!stand) {
        setMessage('TAP A HIGHLIGHTED GATE');
        return;
      }
      const result = giveCommand(shift.world, selectedId, { type: 'taxiToGate', gate: stand.id });
      setPicking(false);
      setMessage(result.ok ? null : result.reason);
      return;
    }
    setSelectedId(planeAt(shift.world, mapX, mapY, radius)?.ac.id ?? null);
  }

  function handleCommand(type: CommandType) {
    if (!selectedId) return;
    if (type === 'taxiToGate') {
      setPicking(true);
      setMessage('TAP A HIGHLIGHTED GATE');
      return;
    }
    const result = giveCommand(shift.world, selectedId, { type } as Command);
    setMessage(result.ok ? null : result.reason);
  }

  // the React Compiler memoizes this, so the gesture is only rebuilt when handleTap's inputs change
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => handleTap(e.x, e.y));
  const gesture = Gesture.Simultaneous(cameraGesture, tap);

  return (
    <View style={styles.root}>
      <GestureDetector gesture={gesture}>
        <Canvas style={{ width, height }}>
          <Fill color="#0B0E1A" />
          {/* everything in map space shares one camera transform */}
          <Group transform={mapTransform}>
            {map && (
              <Image
                image={map}
                x={0}
                y={0}
                width={MAP_WIDTH}
                height={MAP_HEIGHT}
                fit="fill"
                sampling={{ filter: FilterMode.Nearest, mipmap: MipmapMode.None }}
              />
            )}
            {showDebug && <DebugOverlay />}
            <Picture picture={planes} />
          </Group>
          {/* UI pinned to the map but drawn at a fixed size */}
          {LOCK_BADGES.map((b) => (
            <LockBadge key={`${b.unlockId}@${b.x},${b.y}`} x={b.x} y={b.y} camera={camera} />
          ))}
        </Canvas>
      </GestureDetector>

      <RadioLog
        world={shift.world}
        onSelect={(id) => {
          if (!picking && shift.world.planes.has(id)) setSelectedId(id);
        }}
      />
      <ScheduleBoard
        shift={shift}
        onSelect={(id) => {
          if (!picking && shift.world.planes.has(id)) setSelectedId(id);
        }}
      />
      <ControlPanel
        world={shift.world}
        selectedId={selectedId}
        picking={picking}
        message={message}
        onCommand={handleCommand}
        onCancelPick={() => {
          setPicking(false);
          setMessage(null);
        }}
      />
      {__DEV__ && <DevToolbar debug={showDebug} onToggleDebug={() => setShowDebug((v) => !v)} />}
      {!over && <PauseButton onPress={() => setPaused(true)} />}

      {/* last, so they cover everything above */}
      {paused && !showReport && (
        <PauseMenu
          timeLeft={clockText(shift.config.length - shift.world.time)}
          onResume={() => setPaused(false)}
          onRestart={onRetry}
        />
      )}
      {showReport && (
        <ShiftReport
          score={scoreShift(shift.world, shift.schedule)}
          onRetry={onRetry}
          onNext={onNext}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
