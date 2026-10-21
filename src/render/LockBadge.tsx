import { Group, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';

import { NORMAL } from './camera';
import type { Camera } from './useCamera';

// 12 x 13 padlock. Each character is one pixel; '.' = transparent.
const LOCK_ICON = [
  '....ssss....',
  '...s....s...',
  '..s......s..',
  '..s......s..',
  '..s......s..',
  '.oooooooooo.',
  '.obbbbbbbbo.',
  '.obbbkkbbbo.',
  '.obbbkkbbbo.',
  '.obbbbkbbbo.',
  '.obbbbkbbbo.',
  '.obbbbbbbbo.',
  '.oooooooooo.',
];
const COLORS: Record<string, string> = {
  s: '#A3B0C7', // Mist: shackle
  o: '#0B0E1A', // Night ink: outline
  b: '#F2C14E', // Taxi yellow: body
  k: '#0B0E1A', // Night ink: keyhole
};
const PAD = 3; // plate border around the icon, in icon pixels
const PLATE_W = LOCK_ICON[0].length + PAD * 2;
const PLATE_H = LOCK_ICON.length + PAD * 2;

/** Plate + padlock as one picture, in icon pixels, centred on (0, 0). Built once. */
const LOCK_PICTURE = createPicture((canvas) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    paint.setColor(Skia.Color(color));
    canvas.drawRect(Skia.XYWHRect(x - PLATE_W / 2, y - PLATE_H / 2, w, h), paint);
  };
  rect(0, 0, PLATE_W, PLATE_H, '#5E6E91'); // Steel border
  rect(1, 1, PLATE_W - 2, PLATE_H - 2, '#1C2440'); // Deep navy fill
  LOCK_ICON.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (COLORS[ch]) rect(PAD + x, PAD + y, 1, 1, COLORS[ch]);
    }),
  );
});

type Props = { x: number; y: number; camera: Camera }; // x, y = icon centre in map virtual px

/**
 * A lock icon pinned to a spot on the map. Its POSITION follows the camera (pan and zoom),
 * but its SIZE always uses the Normal scale, so it never shrinks in Overview.
 */
export function LockBadge({ x, y, camera }: Props) {
  const { scales, pixelRatio } = camera;
  const uiScale = scales[NORMAL];
  const transform = useDerivedValue(() => {
    const s = scales[camera.level.value];
    // centre of the badge in device px, snapped to a whole pixel
    const cx = Math.round((x - camera.x.value) * s);
    const cy = Math.round((y - camera.y.value) * s);
    return [
      { translateX: cx / pixelRatio },
      { translateY: cy / pixelRatio },
      { scale: uiScale / pixelRatio },
    ];
  });
  return (
    <Group transform={transform}>
      <Picture picture={LOCK_PICTURE} />
    </Group>
  );
}
