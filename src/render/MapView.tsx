import { Canvas, FilterMode, Image, MipmapMode, useImage } from '@shopify/react-native-skia';
import { useWindowDimensions } from 'react-native';
import { LockBadge } from './LockBadge';
import { LOCK_BADGES } from './lockBadges';
import { getPixelViewport, toDp } from './pixelViewport';
const MAP_WIDTH = 1120;
const MAP_HEIGHT = 640;

// Where the camera starts: between gates A3–A13 and runway 14R (virtual px)
const START_FOCUS = { x: 520, y: 240 };

export function MapView() {
  const { width, height } = useWindowDimensions();
  const vp = getPixelViewport(width, height);
  const uiVp = getPixelViewport(width, height); // UI size stays the same at every zoom

  const map = useImage(require('../../assets/map/klia-map-mvp.png'));

  // Camera = top-left corner of the screen, in virtual px, kept inside the map
  const camX = Math.round(clamp(START_FOCUS.x - vp.viewWidth / 2, 0, MAP_WIDTH - vp.viewWidth));
  const camY = Math.round(clamp(START_FOCUS.y - vp.viewHeight / 2, 0, MAP_HEIGHT - vp.viewHeight));

  return (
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
        ></Image>
      )}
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
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
