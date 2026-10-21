import { type SkPicture, Skia, createPicture } from '@shopify/react-native-skia';

// 16 x 16 placeholder airliner, nose pointing RIGHT (heading 0). Final art comes in Phase 5.
const PLANE = [
  '................',
  '......oo........',
  '......owo.......',
  '.......owo......',
  '..o.....owo.....',
  '..oto...owwo....',
  '..ottooooowwooo.',
  '..owwwwwwwwwwwco',
  '..owwwwwwwwwwwco',
  '..ottooooowwooo.',
  '..oto...owwo....',
  '..o.....owo.....',
  '.......owo......',
  '......owo.......',
  '......oo........',
  '................',
];
const COLORS: Record<string, string> = {
  o: '#0B0E1A', // Night ink: outline
  w: '#EEF1F5', // Paper white: body
  t: '#F2C14E', // tail accent (airline colour later)
  c: '#4DB8DD', // cockpit windows
};
export const SPRITE_SIZE = 16;

/** The sprite as a Skia picture, centred on (0, 0) so it rotates around its middle. Built once. */
export const PLANE_PICTURE: SkPicture = createPicture((canvas) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(false); // hard pixel edges, even when rotated
  PLANE.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const color = COLORS[ch];
      if (!color) return;
      paint.setColor(Skia.Color(color));
      canvas.drawRect(Skia.XYWHRect(x - SPRITE_SIZE / 2, y - SPRITE_SIZE / 2, 1, 1), paint);
    });
  });
});
