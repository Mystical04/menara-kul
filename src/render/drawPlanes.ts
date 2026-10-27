import {
  PaintStyle,
  type SkCanvas,
  type SkPaint,
  type SkPicture,
  Skia,
  createPicture,
} from '@shopify/react-native-skia';

import { planesInConflict } from '@/sim/conflicts';
import type { GraphNode } from '@/sim/graphTypes';
import { KLIA } from '@/sim/klia';
import { isWaitingForYou } from '@/sim/radio';
import type { Plane, World } from '@/sim/world';

import { PLANE_PICTURE } from './aircraftSprite';
import { GLYPH_H, drawPixelText, textWidth } from './pixelFont';

const MAP_BOUNDS = Skia.XYWHRect(0, 0, 1120, 640);
const STEP = 360 / 16; // the art rules: rotate in 16 steps of 22.5 degrees
const CYAN = Skia.Color('#4DB8DD'); // Radar cyan = "selected" in the palette rules
const AMBER = Skia.Color('#EE8434'); // Warning amber = "needs you"
const RED = Skia.Color('#D9443A'); // Alarm red = conflict
const LABEL_COLOURS = {
  normal: '#EEF1F5',
  selected: '#4DB8DD',
  waiting: '#EE8434',
  conflict: '#D9443A',
};
const LABEL_GAP = 13; // label top edge, in px below the plane's centre (clear of the brackets)
const GATE_SIGN = { normal: '#F2C14E', selected: '#4DB8DD' }; // Taxi yellow; cyan = selected plane's gate
const SIGN_OFFSET = 13; // px from the stand point to the terminal wall, in the direction the nose points
const DASH = [3, 2]; // tracking line: 3 px on, 2 px off
const DASH_SPEED = 8; // px per second the dashes march towards the destination

// gate signs only for stands that are open (locked areas show a padlock instead)
const OPEN_STANDS = KLIA.nodes.filter((n) => n.kind === 'stand' && !n.requires && n.name);

export type DrawOptions = {
  selectedId: string | null; // gets cyan corner brackets, a tracking line and its gate sign in cyan
  gates: GraphNode[] | null; // gates to highlight (while picking a gate), or null
  labels: boolean; // callsigns and gate signs (off in Overview, where they would be too small to read)
};

/**
 * Draws gate highlights, every plane and the selection into one Skia picture, in map virtual px.
 * `alpha` (0..1) blends between each plane's previous and current tick position.
 */
export function drawPlanes(
  world: World,
  alpha: number,
  { selectedId, gates, labels }: DrawOptions,
): SkPicture {
  return createPicture((canvas) => {
    const paint = Skia.Paint();
    paint.setAntiAlias(false);
    paint.setColor(CYAN);
    const amber = Skia.Paint();
    amber.setAntiAlias(false);
    amber.setColor(AMBER);
    const blinkOn = Math.floor(world.time * 2) % 2 === 0; // on/off twice a second
    const red = Skia.Paint();
    red.setAntiAlias(false);
    red.setColor(RED);
    const inConflict = planesInConflict(world);
    const crashed = new Set(world.collision?.planeIds ?? []);

    const selected = selectedId ? world.planes.get(selectedId) : undefined;

    // 0. gate signs on the terminal wall; the selected plane's gate turns cyan
    if (labels)
      for (const stand of OPEN_STANDS) {
        const colour = stand.id === selected?.ac.gate ? GATE_SIGN.selected : GATE_SIGN.normal;
        gateSign(canvas, stand, colour);
      }

    // 1. free gates the player can pick (under the planes)
    for (const g of gates ?? [])
      box(canvas, paint, Math.round(g.x) - 12, Math.round(g.y) - 12, 24, 24);

    // 1b. the selected plane's route ahead, as marching dashes (under the planes)
    if (selected) trackingLine(canvas, selected, alpha, world.time);

    // 2. planes
    const placed: { label: SkPicture; x: number; y: number }[] = [];
    for (const plane of world.planes.values()) {
      const { x, y } = drawPosition(plane, alpha);
      if (labels) {
        const colour =
          inConflict.has(plane.ac.id) || crashed.has(plane.ac.id)
            ? LABEL_COLOURS.conflict
            : plane.ac.id === selectedId
              ? LABEL_COLOURS.selected
              : isWaitingForYou(plane)
                ? LABEL_COLOURS.waiting
                : LABEL_COLOURS.normal;
        placed.push({ label: labelPicture(plane.ac.callsign, colour), x, y });
      }
      const degrees = Math.round((plane.heading * 180) / Math.PI / STEP) * STEP;
      canvas.save();
      canvas.translate(x, y); // whole pixels: no shimmering
      canvas.rotate(degrees, 0, 0);
      canvas.drawPicture(PLANE_PICTURE);
      canvas.restore();

      // 3. selection: corner brackets around the selected plane (not rotated)
      if (plane.ac.id === selectedId) brackets(canvas, paint, x - 11, y - 11, 22);

      // 3b. conflict alert: a blinking red box (steady after a collision, when time stops)
      if (crashed.has(plane.ac.id) || (blinkOn && inConflict.has(plane.ac.id)))
        box(canvas, red, x - 13, y - 13, 26, 26);

      // 4. waiting for a clearance: a blinking amber "!" above the plane's right shoulder
      if (blinkOn && isWaitingForYou(plane)) exclamation(canvas, amber, x + 9, y - 15);
    }

    // 5. callsigns, after ALL planes so another plane never covers a label
    for (const { label, x, y } of placed) {
      canvas.save();
      canvas.translate(x, y + LABEL_GAP);
      canvas.drawPicture(label);
      canvas.restore();
    }
  }, MAP_BOUNDS);
}

/** Where a plane is drawn: between its previous and current tick position, snapped to whole px. */
function drawPosition(plane: Plane, alpha: number) {
  return {
    x: Math.round(plane.prevX + (plane.x - plane.prevX) * alpha),
    y: Math.round(plane.prevY + (plane.y - plane.prevY) * alpha),
  };
}

/** Dashed cyan line from the plane through the rest of its path (or round its hold while circling). */
function trackingLine(canvas: SkCanvas, plane: Plane, alpha: number, time: number) {
  const path = Skia.PathBuilder.Make(); // paths are immutable: build, then detach() below
  // +0.5: a 1 px line centred on a pixel centre covers exactly one pixel (no blur)
  if (plane.orbit) {
    path.addCircle(
      Math.round(plane.orbit.cx) + 0.5,
      Math.round(plane.orbit.cy) + 0.5,
      plane.orbit.r,
    );
  } else {
    const ahead = plane.path.slice(plane.next);
    if (ahead.length === 0) return;
    const { x, y } = drawPosition(plane, alpha);
    path.moveTo(x + 0.5, y + 0.5);
    for (const p of ahead) path.lineTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5);
  }
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  paint.setColor(CYAN);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(1);
  // a negative, growing phase moves the dashes forward along the path
  const period = DASH[0] + DASH[1];
  paint.setPathEffect(Skia.PathEffect.MakeDash(DASH, -((time * DASH_SPEED) % period)));
  canvas.drawPath(path.detach(), paint);
}

/** A gate number on a dark plate, on the terminal wall in front of the stand's nose. */
function gateSign(canvas: SkCanvas, stand: GraphNode, colour: string) {
  const sign = labelPicture(stand.name!, colour);
  const half = Math.ceil((textWidth(stand.name!) + 2) / 2); // labelPicture is centred on x = 0
  const top = -Math.ceil((GLYPH_H + 2) / 2);
  const [dx, dy] =
    stand.nose === 'left'
      ? [-SIGN_OFFSET - half, top]
      : stand.nose === 'up'
        ? [0, -SIGN_OFFSET - (GLYPH_H + 2)]
        : stand.nose === 'down'
          ? [0, SIGN_OFFSET]
          : [SIGN_OFFSET + half, top]; // 'right' (all MVP gates)
  canvas.save();
  canvas.translate(Math.round(stand.x + dx), Math.round(stand.y + dy));
  canvas.drawPicture(sign);
  canvas.restore();
}

/** Label pictures, built once per callsign + colour (a few dozen rects each, so worth keeping). */
const labelCache = new Map<string, SkPicture>();

/** The callsign on a dark plate with a 1 px margin, centred horizontally on (0, 0), top edge at y = 0. */
function labelPicture(callsign: string, colour: string): SkPicture {
  const key = `${callsign}|${colour}`;
  const cached = labelCache.get(key);
  if (cached) return cached;
  if (labelCache.size > 200) labelCache.clear(); // old callsigns have left the map

  const w = textWidth(callsign) + 2;
  const h = GLYPH_H + 2;
  const left = -Math.ceil(w / 2);
  const picture = createPicture(
    (canvas) => {
      const paint = Skia.Paint();
      paint.setAntiAlias(false);
      paint.setColor(Skia.Color('#0B0E1A')); // Night ink plate
      canvas.drawRect(Skia.XYWHRect(left, 0, w, h), paint);
      paint.setColor(Skia.Color(colour));
      drawPixelText(canvas, paint, callsign, left + 1, 1);
    },
    Skia.XYWHRect(left, 0, w, h),
  );
  labelCache.set(key, picture);
  return picture;
}

/** 1 px outline of a rectangle, drawn as 4 thin filled rects (crisp at any whole-number scale). */
function box(canvas: SkCanvas, paint: SkPaint, x: number, y: number, w: number, h: number) {
  canvas.drawRect(Skia.XYWHRect(x, y, w, 1), paint);
  canvas.drawRect(Skia.XYWHRect(x, y + h - 1, w, 1), paint);
  canvas.drawRect(Skia.XYWHRect(x, y, 1, h), paint);
  canvas.drawRect(Skia.XYWHRect(x + w - 1, y, 1, h), paint);
}

/** A 2 x 9 px "!" with its top-left corner at (x, y): a 6 px bar, a 1 px gap, a 2 x 2 dot. */
function exclamation(canvas: SkCanvas, paint: SkPaint, x: number, y: number) {
  canvas.drawRect(Skia.XYWHRect(x, y, 2, 6), paint);
  canvas.drawRect(Skia.XYWHRect(x, y + 7, 2, 2), paint);
}

/** Four 4-px corner brackets around a square, the classic retro "selected" marker. */
function brackets(canvas: SkCanvas, paint: SkPaint, x: number, y: number, size: number) {
  const L = 4;
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + size - 1, y, -1, 1],
    [x, y + size - 1, 1, -1],
    [x + size - 1, y + size - 1, -1, -1],
  ]) {
    canvas.drawRect(Skia.XYWHRect(dx > 0 ? cx : cx - L + 1, cy, L, 1), paint);
    canvas.drawRect(Skia.XYWHRect(cx, dy > 0 ? cy : cy - L + 1, 1, L), paint);
  }
}
