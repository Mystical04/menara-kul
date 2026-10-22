import { Canvas, FilterMode, Image, MipmapMode, Rect, useImage } from '@shopify/react-native-skia';
import { PixelRatio, StyleSheet, useWindowDimensions } from 'react-native';

import { MAP_HEIGHT, MAP_WIDTH } from '@/render/camera';

import { PALETTE } from './theme';

/**
 * The airport map filling the screen behind a menu, darkened so text on top stays readable.
 * Scaled by a whole number of device pixels per map pixel, so the pixel art stays sharp.
 */
export function MapBackdrop() {
  const { width, height } = useWindowDimensions();
  const map = useImage(require('../../assets/map/klia-map-mvp.png'));

  const pr = PixelRatio.get();
  const scale = Math.max(
    1,
    Math.ceil(Math.max((width * pr) / MAP_WIDTH, (height * pr) / MAP_HEIGHT)),
  );
  const w = (MAP_WIDTH * scale) / pr;
  const h = (MAP_HEIGHT * scale) / pr;

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={height} color={PALETTE.ink} />
      {map && (
        <Image
          image={map}
          x={Math.round(((width - w) / 2) * pr) / pr}
          y={Math.round(((height - h) / 2) * pr) / pr}
          width={w}
          height={h}
          fit="fill"
          sampling={{ filter: FilterMode.Nearest, mipmap: MipmapMode.None }}
        />
      )}
      <Rect x={0} y={0} width={width} height={height} color={PALETTE.ink} opacity={0.72} />
    </Canvas>
  );
}
