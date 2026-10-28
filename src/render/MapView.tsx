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
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import { type Command, type CommandType } from '@/sim/aircraft';
import type { Airport } from '@/sim/airport';
import type { ShiftConfig } from '@/sim/schedule';
import type { ShiftOutcome } from '@/sim/career';
import { type ShiftScore, scoreShift } from '@/sim/score';
import { freeGates, planeAt, standAt } from '@/sim/select';
import { type Shift, createShift } from '@/sim/shift';
import { clockText } from '@/sim/upcoming';
import { giveCommand, tick } from '@/sim/world';
import { useSettings } from '@/store/settings';
import { Briefing } from '@/ui/Briefing';
import { ControlPanel } from '@/ui/ControlPanel';
import { DevToolbar } from '@/ui/DevToolbar';
import { Hud } from '@/ui/Hud';
import { GameMenuButton, PauseMenu } from '@/ui/PauseMenu';
import { RadioLog } from '@/ui/RadioLog';
import { ScheduleBoard } from '@/ui/ScheduleBoard';
import { ShiftReport } from '@/ui/ShiftReport';
import { SpeedControl } from '@/ui/SpeedControl';
import { StripBoard } from '@/ui/StripBoard';
import { PALETTE, UI_FONT } from '@/ui/theme';
import { useRadioVoice } from '@/ui/useRadioVoice';

import { MAP_HEIGHT, MAP_WIDTH, NORMAL, OVERVIEW } from './camera';
import { DebugOverlay } from './DebugOverlay';
import { drawPlanes } from './drawPlanes';
import type { Speed } from './gameClock';
import { LockBadge } from './LockBadge';
import { LockedAreas } from './LockedAreas';
import { LOCK_BADGES } from './lockBadges';
import { useCamera } from './useCamera';
import { useGameLoop } from './useGameLoop';

const EMPTY_PICTURE = createPicture(() => {});
const TOUCH_RADIUS = 16; // virtual px at Normal zoom = a 32 x 32 touch target (~9 mm)
const MESSAGE_SECONDS = 3;
const SIDE_WIDTH = 168; // the right-hand column: HUD, schedule, strip board

// Where the camera starts, for each runway end in use: its final approach fix and exit in view
// (on 14R the gates A3–A13 too; on 32L they are a short pan to the left)
const START_FOCUS: Record<string, { x: number; y: number }> = {
  '14R': { x: 520, y: 240 },
  '32L': { x: 860, y: 250 },
};

type Props = {
  config: ShiftConfig; // which shift to play
  airport: Airport; // what the player has unlocked and upgraded
  title: string; // on the briefing, e.g. "EVENING PEAK · 18:00"
  onFinished: (score: ShiftScore) => ShiftOutcome; // records the result in the career, once
  onRetry: () => void; // end-of-shift buttons (Retry is also the pause menu's Restart)
  onNext: () => void;
};

const CRASH_PAUSE_MS = 2000; // after a collision, let the player see it before the report

export function MapView({ config, airport, title, onFinished, onRetry, onNext }: Props) {
  const { width, height } = useWindowDimensions();
  // the shift: created once (lazy initial state), lives as long as this screen
  const [shift] = useState(() => createShift(config, airport));
  // the camera only uses the part of the screen left of the column, so the east end of the map
  // (where 32L arrivals come in) can be scrolled out from under it
  const mapWidth = width - SIDE_WIDTH - 16;
  const focus = START_FOCUS[shift.world.runway.name] ?? START_FOCUS['14R'];
  const { camera, mapTransform, gesture: cameraGesture } = useCamera(mapWidth, height, focus);

  const [showDebug, setShowDebug] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false); // Resume / Restart / Quit: freezes the game
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false); // waiting for the player to tap a gate
  const [message, setMessage] = useState<string | null>(null);

  const [over, setOver] = useState(false); // time is up, or a collision
  const [showReport, setShowReport] = useState(false);
  const [outcome, setOutcome] = useState<ShiftOutcome | null>(null); // RP earned, new best...
  const finished = useRef(false); // the result went into the career already
  const [started, setStarted] = useState(false); // the briefing is read and START pressed
  const [speed, setSpeed] = useState<Speed>(0); // 0 = paused: the clock waits for START
  // read radio calls out loud (quiet while paused, in the menu, and once the shift is over)
  const radioVoice = useSettings((s) => s.radioVoice); // the player can turn it off in Settings
  useRadioVoice(shift.world, radioVoice && !over && speed > 0 && !menuOpen);
  // the planes as one picture; updated every frame WITHOUT re-rendering React
  const planes = useSharedValue(EMPTY_PICTURE);
  const map = useImage(require('../../assets/map/klia-map.png')); // the whole airport; LockedAreas dims what's shut
  useGameLoop({
    speed: menuOpen ? 0 : speed, // the menu freezes time without changing the chosen speed
    onTick: () => {
      if (shift.isOver()) {
        if (!finished.current) {
          // the first tick after the end: the result goes into the career, exactly once
          finished.current = true;
          setOutcome(onFinished(scoreShift(shift.world, shift.schedule)));
        }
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

  // pause when the app goes to the background (a phone call, switching apps)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setSpeed(0);
    });
    return () => subscription.remove();
  }, []);

  // Android back button: opens the menu (or closes it) instead of quitting mid-shift
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenuOpen((open) => !open);
      return true; // handled: don't leave the screen
    });
    return () => sub.remove();
  }, []);

  // the end-of-shift report: straight away when time is up, a moment later after a collision
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => setShowReport(true), shift.world.collision ? CRASH_PAUSE_MS : 0);
    if (__DEV__) logShiftForPlaytest(shift); // read it in the Metro terminal after a friend's shift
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
            <LockedAreas unlocked={airport.unlocked} />
            {showDebug && <DebugOverlay />}
            <Picture picture={planes} />
          </Group>
          {/* UI pinned to the map but drawn at a fixed size */}
          {LOCK_BADGES.filter((b) => !airport.unlocked.has(b.unlockId)).map((b) => (
            <LockBadge key={`${b.unlockId}@${b.x},${b.y}`} x={b.x} y={b.y} camera={camera} />
          ))}
        </Canvas>
      </GestureDetector>

      {speed === 0 && started && !over && !menuOpen && (
        <View style={styles.pausedBox} pointerEvents="none">
          <Text style={styles.paused}>PAUSED</Text>
        </View>
      )}
      <RadioLog
        world={shift.world}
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
      {/* right-hand column: clock and score, what's coming, the strip board, and (in development) the switches */}
      <View style={styles.side}>
        <Hud shift={shift} />
        <SpeedControl speed={speed} onChange={setSpeed} />
        <ScheduleBoard
          shift={shift}
          onSelect={(id) => {
            if (!picking && shift.world.planes.has(id)) setSelectedId(id);
          }}
        />
        <StripBoard
          world={shift.world}
          selectedId={selectedId}
          onSelect={(id) => {
            if (!picking) setSelectedId(id);
          }}
        />
        {__DEV__ && <DevToolbar debug={showDebug} onToggleDebug={() => setShowDebug((v) => !v)} />}
      </View>
      {started && !over && (
        <View style={styles.menuButton}>
          <GameMenuButton onPress={() => setMenuOpen(true)} />
        </View>
      )}

      {/* last, so they cover everything above */}
      {menuOpen && started && !showReport && (
        <PauseMenu
          timeLeft={clockText(shift.config.length - shift.world.time)}
          onResume={() => setMenuOpen(false)}
          onRestart={onRetry}
        />
      )}
      {!started && (
        <Briefing
          title={title}
          config={shift.config}
          runway={shift.world.runway}
          onStart={() => {
            setStarted(true);
            setSpeed(1);
            setMenuOpen(false); // in case Android back was pressed during the briefing
          }}
        />
      )}
      {showReport && (
        <ShiftReport
          score={scoreShift(shift.world, shift.schedule)}
          outcome={outcome}
          onRetry={onRetry}
          onNext={onNext}
        />
      )}
    </View>
  );
}

/** One line per shift in the Metro terminal: the score, and how long each leg waited. */
function logShiftForPlaytest(shift: Shift) {
  const score = scoreShift(shift.world, shift.schedule);
  const legs = shift.world.log
    .filter((e) => e.delay !== undefined)
    .map((e) => `${e.callsign}${e.type === 'airborne' ? ' dep' : ' arr'} +${e.delay}s`);
  console.log(
    `[playtest] seed ${shift.config.seed}: ${score.points}/${score.best}, ${score.stars} stars,`,
    score.lines.filter((l) => l.count > 0).map((l) => `${l.label} x${l.count}`),
    legs,
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  side: { position: 'absolute', top: 8, right: 8, bottom: 8, width: SIDE_WIDTH, gap: 6 },
  menuButton: { position: 'absolute', top: 8, right: 8 + SIDE_WIDTH + 6 }, // just left of the column
  pausedBox: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: SIDE_WIDTH, // centred on the map, not under the right-hand column
    alignItems: 'center',
    justifyContent: 'center',
  },
  paused: {
    fontFamily: UI_FONT,
    fontSize: 24,
    fontWeight: 'bold',
    color: PALETTE.white,
    backgroundColor: 'rgba(11, 14, 26, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
