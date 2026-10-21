import { useMemo } from 'react';
import { PixelRatio } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { type SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';

import {
  CLOSE,
  MAP_HEIGHT,
  MAP_WIDTH,
  NORMAL,
  OVERVIEW,
  clampAxis,
  zoomAround,
  zoomScales,
} from './camera';

const PINCH_STEP = 1.3; // pinch 30% further apart/closer to change one zoom level

export type Camera = {
  x: SharedValue<number>; // top-left of the screen, map virtual px
  y: SharedValue<number>;
  level: SharedValue<number>; // OVERVIEW, NORMAL or CLOSE
  scales: number[]; // device px per virtual px for each level
  pixelRatio: number;
};

/**
 * The camera: drag to pan, pinch to step between Overview / Normal / Close.
 * Everything lives in shared values and runs on the UI thread, so dragging never re-renders React.
 */
export function useCamera(widthDp: number, heightDp: number, focus: { x: number; y: number }) {
  const pixelRatio = PixelRatio.get();
  const deviceW = Math.round(widthDp * pixelRatio);
  const deviceH = Math.round(heightDp * pixelRatio);
  const scales = useMemo(() => zoomScales(deviceW, deviceH), [deviceW, deviceH]);

  const level = useSharedValue(NORMAL);
  const x = useSharedValue(
    clampAxis(focus.x - deviceW / scales[NORMAL] / 2, deviceW / scales[NORMAL], MAP_WIDTH),
  );
  const y = useSharedValue(
    clampAxis(focus.y - deviceH / scales[NORMAL] / 2, deviceH / scales[NORMAL], MAP_HEIGHT),
  );
  const pinchBase = useSharedValue(1);

  // map space -> screen: move by the camera (snapped to whole device px), then scale up
  const mapTransform = useDerivedValue(() => {
    const s = scales[level.value];
    return [
      { translateX: Math.round(-x.value * s) / pixelRatio },
      { translateY: Math.round(-y.value * s) / pixelRatio },
      { scale: s / pixelRatio },
    ];
  });

  const gesture = useMemo(() => {
    const pan = Gesture.Pan().onChange((e) => {
      const s = scales[level.value];
      // finger moved changeX dp = changeX * pixelRatio device px = that / s virtual px
      x.set(clampAxis(x.value - (e.changeX * pixelRatio) / s, deviceW / s, MAP_WIDTH));
      y.set(clampAxis(y.value - (e.changeY * pixelRatio) / s, deviceH / s, MAP_HEIGHT));
    });

    const pinch = Gesture.Pinch()
      .onStart(() => {
        pinchBase.set(1);
      })
      .onUpdate((e) => {
        const ratio = e.scale / pinchBase.value;
        const step = ratio > PINCH_STEP ? 1 : ratio < 1 / PINCH_STEP ? -1 : 0;
        const next = Math.min(CLOSE, Math.max(OVERVIEW, level.value + step));
        if (next === level.value) return;
        const oldS = scales[level.value];
        const newS = scales[next];
        const fx = e.focalX * pixelRatio;
        const fy = e.focalY * pixelRatio;
        level.set(next);
        x.set(clampAxis(zoomAround(x.value, fx, oldS, newS), deviceW / newS, MAP_WIDTH));
        y.set(clampAxis(zoomAround(y.value, fy, oldS, newS), deviceH / newS, MAP_HEIGHT));
        pinchBase.set(e.scale); // the next level needs another 30% of pinching
      });

    return Gesture.Simultaneous(pan, pinch);
  }, [scales, deviceW, deviceH, pixelRatio, level, x, y, pinchBase]);

  const camera: Camera = { x, y, level, scales, pixelRatio };
  return { camera, mapTransform, gesture };
}
