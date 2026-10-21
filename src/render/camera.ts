/**
 * Camera maths: pure functions, no React. All of them are 'worklet's so they can also run
 * on the UI thread inside gestures (smooth dragging without touching React).
 * Units: camera x/y = top-left corner of the screen in map virtual px.
 *        scale = device pixels per virtual pixel (always a whole number: sharp pixels).
 */

export const MAP_WIDTH = 1120;
export const MAP_HEIGHT = 640;
const VIRTUAL_HEIGHT = 270; // Normal zoom: 270 virtual rows fill the screen height

export const OVERVIEW = 0;
export const NORMAL = 1;
export const CLOSE = 2;

/** The three zoom levels as whole-number scales: [Overview, Normal, Close]. */
export function zoomScales(deviceW: number, deviceH: number): number[] {
  'worklet';
  const normal = Math.max(1, Math.floor(deviceH / VIRTUAL_HEIGHT));
  const fit = Math.max(1, Math.floor(Math.min(deviceW / MAP_WIDTH, deviceH / MAP_HEIGHT)));
  return [Math.min(fit, normal), normal, normal * 2];
}

/**
 * Keeps one camera axis inside the map. If the whole map fits on screen along this axis,
 * centre it instead (the camera goes negative, leaving equal margins on both sides).
 */
export function clampAxis(camera: number, view: number, map: number): number {
  'worklet';
  if (view >= map) return (map - view) / 2;
  return Math.min(Math.max(camera, 0), map - view);
}

/**
 * New camera position after changing scale, keeping the map point under `focal` (device px
 * from the screen's left/top edge) exactly where it was. This is what makes pinch-zoom feel right.
 */
export function zoomAround(
  camera: number,
  focal: number,
  oldScale: number,
  newScale: number,
): number {
  'worklet';
  const mapPoint = camera + focal / oldScale; // map px under the fingers
  return mapPoint - focal / newScale;
}
