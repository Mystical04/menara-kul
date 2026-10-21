import { DashPathEffect, Group, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { useMemo } from 'react';

import { getFix, getNode, KLIA } from '@/sim/klia';

import { toDp, type PixelViewport } from './pixelViewport';

type Props = { camX: number; camY: number; vp: PixelViewport };

/** Draws the taxi graph and air routes on top of the map, so you can check they line up. */
export function DebugOverlay({ camX, camY, vp }: Props) {
  const p = useMemo(() => buildPaths(), []); // the graph never changes, so build the paths once

  // Same transform as the map: shift by the camera, then scale virtual px -> dp.
  // Everything inside this Group is drawn in map virtual px.
  // The final -0.5 shift puts 1 px lines exactly on a pixel (the map's yellow centrelines)
  // instead of half-way between two pixels.
  const transform = [
    { translateX: toDp(-camX, vp) },
    { translateY: toDp(-camY, vp) },
    { scale: vp.scale / vp.pixelRatio },
    { translateX: -0.5 },
    { translateY: -0.5 },
  ];

  return (
    <Group transform={transform}>
      {/* ground */}
      <Path path={p.lockedEdges} color="#5E6E91" style="stroke" strokeWidth={1} />
      <Path path={p.taxiEdges} color="#4DB8DD" style="stroke" strokeWidth={1} />
      <Path path={p.oneWayArrows} color="#EEF1F5" style="stroke" strokeWidth={1} />
      <Path path={p.runwayEdges} color="#EEF1F5" style="stroke" strokeWidth={1} />
      <Path path={p.standEdges} color="#8FCB6B" style="stroke" strokeWidth={1} />
      <Path path={p.taxiNodes} color="#EEF1F5" />
      <Path path={p.holdingNodes} color="#D9443A" />
      <Path path={p.runwayNodes} color="#F2C14E" />
      <Path path={p.standNodes} color="#8FCB6B" />

      {/* air */}
      <Path path={p.arrivals} color="#4DB8DD" style="stroke" strokeWidth={1} />
      <Path path={p.missedApproaches} color="#EE8434" style="stroke" strokeWidth={1}>
        <DashPathEffect intervals={[4, 3]} />
      </Path>
      <Path path={p.departures} color="#8FCB6B" style="stroke" strokeWidth={1} />
      <Path path={p.holds} color="#4DB8DD" style="stroke" strokeWidth={1} />
      <Path path={p.fixes} color="#EEF1F5" />
    </Group>
  );
}

// ---------- build all overlay shapes from the graph (runs once) ----------

function buildPaths() {
  const make = () => Skia.Path.Make();
  const p = {
    taxiEdges: make(),
    lockedEdges: make(),
    runwayEdges: make(),
    standEdges: make(),
    oneWayArrows: make(),
    taxiNodes: make(),
    holdingNodes: make(),
    runwayNodes: make(),
    standNodes: make(),
    arrivals: make(),
    missedApproaches: make(),
    departures: make(),
    holds: make(),
    fixes: make(),
  };

  for (const e of KLIA.edges) {
    const a = getNode(e.from);
    const b = getNode(e.to);
    const target =
      e.kind === 'runway'
        ? p.runwayEdges
        : e.kind === 'stand'
          ? p.standEdges
          : e.requires
            ? p.lockedEdges
            : p.taxiEdges;
    target.moveTo(a.x, a.y);
    target.lineTo(b.x, b.y);
    if (e.oneWay) addArrow(p.oneWayArrows, a, b);
  }

  for (const n of KLIA.nodes) {
    const square = (path: SkPath, size: number) =>
      path.addRect(Skia.XYWHRect(n.x - size / 2, n.y - size / 2, size, size));
    if (n.kind === 'holding') square(p.holdingNodes, 3);
    else if (n.kind === 'runway-end' || n.kind === 'runway-point') square(p.runwayNodes, 3);
    else if (n.kind === 'stand' || n.kind === 'holding-spot') square(p.standNodes, 4);
    else square(p.taxiNodes, 2);
  }

  const { arrivals, departures, fixes } = KLIA.airspace;
  for (const a of arrivals) {
    polyline(p.arrivals, [...a.route.map(getFix), getNode(a.threshold)]);
    polyline(p.missedApproaches, [getNode(a.threshold), ...a.missedApproach.map(getFix)]);
  }
  for (const d of departures) {
    polyline(p.departures, [getNode(d.lineUp), getNode(d.rollTowards), ...d.route.map(getFix)]);
  }
  for (const f of fixes) {
    if (f.kind === 'holding') p.holds.addCircle(f.x, f.y, f.radius ?? 24);
    else p.fixes.addRect(Skia.XYWHRect(f.x - 2, f.y - 2, 4, 4));
  }
  return p;
}

type Point = { x: number; y: number };

function polyline(path: SkPath, points: Point[]) {
  path.moveTo(points[0].x, points[0].y);
  for (const pt of points.slice(1)) path.lineTo(pt.x, pt.y);
}

/** Small arrowhead in the middle of a one-way edge, pointing the allowed way. */
function addArrow(path: SkPath, a: Point, b: Point) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 8) return;
  const ux = (b.x - a.x) / len; // unit vector along the edge
  const uy = (b.y - a.y) / len;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  path.moveTo(mx - ux * 3 - uy * 2, my - uy * 3 + ux * 2);
  path.lineTo(mx, my);
  path.lineTo(mx - ux * 3 + uy * 2, my - uy * 3 - ux * 2);
}
