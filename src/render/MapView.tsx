import {
  Canvas,
  FilterMode,
  Group,
  Image,
  MipmapMode,
  Picture,
  createPicture,
  useImage,
} from '@shopify/react-native-skia';
import { useState } from 'react';
import { Pressable, useWindowDimensions } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { createDemo } from '@/sim/demo';
import { tick } from '@/sim/world';

import { DebugOverlay } from './DebugOverlay';
import { drawPlanes } from './drawPlanes';
import { LockBadge } from './LockBadge';
import { LOCK_BADGES } from './lockBadges';
import { getPixelViewport, toDp } from './pixelViewport';
import { useGameLoop } from './useGameLoop';

const EMPTY_PICTURE = createPicture(() => {});
const MAP_WIDTH = 1120;
const MAP_HEIGHT = 640;

// Where the camera starts: final approach fix, gates A3–A13 and runway exits C7/C8 all in view
const START_FOCUS = { x: 520, y: 240 };

export function MapView() {
  const { width, height } = useWindowDimensions();
  const vp = getPixelViewport(width, height);
  const uiVp = getPixelViewport(width, height); // UI size stays the same at every zoom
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

  // Camera = top-left corner of the screen, in virtual px, kept inside the map
  const camX = Math.round(clamp(START_FOCUS.x - vp.viewWidth / 2, 0, MAP_WIDTH - vp.viewWidth));
  const camY = Math.round(clamp(START_FOCUS.y - vp.viewHeight / 2, 0, MAP_HEIGHT - vp.viewHeight));

  return (
    <Pressable disabled={!__DEV__} onPress={() => setShowDebug((v) => !v)}>
      <Canvas style={{ width, height }}>
        {map && (
          <Image
            image={map}
            x={toDp(-camX, vp)}
            y={toDp(-camY, vp)}
            width={toDp(MAP_WIDTH, vp)}
            height={toDp(MAP_HEIGHT, vp)}
            fit="fill"
            sampling={{ filter: FilterMode.Nearest, mipmap: MipmapMode.None }}
          />
        )}
        {showDebug && <DebugOverlay camX={camX} camY={camY} vp={vp} />}
        <Group
          transform={[
            { translateX: toDp(-camX, vp) },
            { translateY: toDp(-camY, vp) },
            { scale: vp.scale / vp.pixelRatio },
          ]}
        >
          <Picture picture={planes} />
        </Group>
        {LOCK_BADGES.map((b) => (
          <LockBadge
            key={b.unlockId}
            x={b.x}
            y={b.y}
            camX={camX}
            camY={camY}
            mapVp={vp}
            uiVp={uiVp}
          />
        ))}
      </Canvas>
    </Pressable>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
