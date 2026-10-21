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
import { useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import { createDemo } from '@/sim/demo';
import { tick } from '@/sim/world';

import { MAP_HEIGHT, MAP_WIDTH } from './camera';
import { DebugOverlay } from './DebugOverlay';
import { drawPlanes } from './drawPlanes';
import { LockBadge } from './LockBadge';
import { LOCK_BADGES } from './lockBadges';
import { useCamera } from './useCamera';
import { useGameLoop } from './useGameLoop';

const EMPTY_PICTURE = createPicture(() => {});

// Where the camera starts: final approach fix, gates A3–A13 and runway exits C7/C8 all in view
const START_FOCUS = { x: 520, y: 240 };

export function MapView() {
  const { width, height } = useWindowDimensions();
  const { camera, mapTransform, gesture: cameraGesture } = useCamera(width, height, START_FOCUS);
  const [showDebug, setShowDebug] = useState(false);

  // the simulation: created once (lazy initial state), lives as long as this screen
  const [demo] = useState(createDemo);
  // the planes as one picture; updated every frame WITHOUT re-rendering React
  const planes = useSharedValue(EMPTY_PICTURE);
  useGameLoop({
    onTick: () => {
      tick(demo.world);
      demo.step();
    },
    onFrame: (alpha) => planes.set(drawPlanes(demo.world, alpha)),
  });

  const map = useImage(require('../../assets/map/klia-map-mvp.png'));

  // a quick tap (no drag) toggles the debug overlay in development builds
  const gesture = useMemo(() => {
    const tap = Gesture.Tap()
      .enabled(__DEV__)
      .runOnJS(true)
      .onEnd(() => setShowDebug((v) => !v));
    return Gesture.Simultaneous(cameraGesture, tap);
  }, [cameraGesture]);

  return (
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
          <LockBadge key={b.unlockId} x={b.x} y={b.y} camera={camera} />
        ))}
      </Canvas>
    </GestureDetector>
  );
}
