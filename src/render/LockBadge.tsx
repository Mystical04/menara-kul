import { Group, Rect } from '@shopify/react-native-skia';

import type { PixelViewport } from './pixelViewport';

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
const ICON_W = 12;
const ICON_H = LOCK_ICON.length;
const PAD = 3; // plate border around the icon, in icon pixels

type Props = {
  x: number; // icon centre, map virtual px
  y: number;
  camX: number; // camera top-left, map virtual px
  camY: number;
  mapVp: PixelViewport; // how the MAP is scaled (changes with zoom)
  uiVp: PixelViewport; // how UI is scaled (never changes with zoom)
};

export function LockBadge({ x, y, camX, camY, mapVp, uiVp }: Props) {
  const pr = mapVp.pixelRatio;
  const s = uiVp.scale; // device px per icon pixel: whole number, so it stays sharp
  // Centre of the badge in device px, then its top-left corner snapped to a whole device pixel
  const cx = (x - camX) * mapVp.scale;
  const cy = (y - camY) * mapVp.scale;
  const left = Math.round(cx - ((ICON_W + PAD * 2) * s) / 2);
  const top = Math.round(cy - ((ICON_H + PAD * 2) * s) / 2);
  const dp = (devicePx: number) => devicePx / pr;

  const plateW = (ICON_W + PAD * 2) * s;
  const plateH = (ICON_H + PAD * 2) * s;
  const pixels = [];
  for (let row = 0; row < ICON_H; row++) {
    for (let col = 0; col < ICON_W; col++) {
      const color = COLORS[LOCK_ICON[row][col]];
      if (!color) continue;
      pixels.push(
        <Rect
          key={`${row}-${col}`}
          x={dp(left + (PAD + col) * s)}
          y={dp(top + (PAD + row) * s)}
          width={dp(s)}
          height={dp(s)}
          color={color}
        />,
      );
    }
  }

  return (
    <Group>
      {/* plate: 1-pixel Steel border with a Deep navy fill */}
      <Rect x={dp(left)} y={dp(top)} width={dp(plateW)} height={dp(plateH)} color="#5E6E91" />
      <Rect
        x={dp(left + s)}
        y={dp(top + s)}
        width={dp(plateW - 2 * s)}
        height={dp(plateH - 2 * s)}
        color="#1C2440"
      />
      {pixels}
    </Group>
  );
}
