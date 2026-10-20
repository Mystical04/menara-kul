import { PixelRatio } from 'react-native';

/** The game is designed for a screen at least 270 virtual pixels tall. */
export const VIRTUAL_HEIGHT = 270;

export type PixelViewport = {
  pixelRatio: number;
  scale: number;
  viewWidth: number;
  viewHeight: number;
};

export function getPixelViewport(widthDp: number, heightDp: number): PixelViewport {
  const pixelRatio = PixelRatio.get();
  const deviceW = Math.round(widthDp * pixelRatio);
  const deviceH = Math.round(heightDp * pixelRatio);
  const scale = Math.max(1, Math.floor(deviceH / VIRTUAL_HEIGHT));
  return { pixelRatio, scale, viewWidth: deviceW / scale, viewHeight: deviceH / scale };
}

/** Virtual pixels -> dp, snapped to whole device pixels so nothing blurs. */
export function toDp(virtualPx: number, vp: PixelViewport): number {
  return Math.round(virtualPx * vp.scale) / vp.pixelRatio;
}
