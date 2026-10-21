import { type SkPicture, Skia, createPicture } from '@shopify/react-native-skia';

import type { World } from '@/sim/world';

import { PLANE_PICTURE } from './aircraftSprite';

const MAP_BOUNDS = Skia.XYWHRect(0, 0, 1120, 640);
const STEP = 360 / 16; // the art rules: rotate in 16 steps of 22.5 degrees

/**
 * Draws every plane into one Skia picture, in map virtual px.
 * `alpha` (0..1) blends between each plane's previous and current tick position.
 */
export function drawPlanes(world: World, alpha: number): SkPicture {
  return createPicture((canvas) => {
    for (const plane of world.planes.values()) {
      const x = plane.prevX + (plane.x - plane.prevX) * alpha;
      const y = plane.prevY + (plane.y - plane.prevY) * alpha;
      const degrees = Math.round((plane.heading * 180) / Math.PI / STEP) * STEP;
      canvas.save();
      canvas.translate(Math.round(x), Math.round(y)); // whole pixels: no shimmering
      canvas.rotate(degrees, 0, 0);
      canvas.drawPicture(PLANE_PICTURE);
      canvas.restore();
    }
  }, MAP_BOUNDS);
}
