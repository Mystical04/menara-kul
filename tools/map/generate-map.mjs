// Menara KUL — placeholder map generator.
// Reads tools/map/klia-layout.json and writes:
//   assets/map/klia-map.png      every area drawn as available (used once unlocks exist)
//   assets/map/klia-map-mvp.png  locked areas dimmed with a dither (menu backdrop)
//   assets/map/locks/<id>.png    one see-through dither per unlock, drawn over klia-map.png in game
// Run from the project root:  node tools/map/generate-map.mjs
// No npm packages needed: PNG encoding uses Node's built-in zlib.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const layout = JSON.parse(readFileSync(join(root, 'tools/map/klia-layout.json'), 'utf8'));

// 16-colour palette (Pre Production doc, section 4.3)
const C = {
  ink: '#0B0E1A', navy: '#1C2440', slate: '#33406B', steel: '#5E6E91',
  mist: '#A3B0C7', white: '#EEF1F5', asphalt: '#34383E', tarmac: '#565D66',
  forest: '#1E4A36', grass: '#3D7A4C', green: '#8FCB6B', yellow: '#F2C14E',
  amber: '#EE8434', red: '#D9443A', cyan: '#4DB8DD', sand: '#C9B48F',
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const T = layout.tileSize;
const W = layout.widthTiles * T;
const H = layout.heightTiles * T;

function makeCanvas() {
  const px = new Uint8Array(W * H * 3);
  const set = (x, y, col) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const [r, g, b] = rgb(col);
    const i = (y * W + x) * 3;
    px[i] = r; px[i + 1] = g; px[i + 2] = b;
  };
  const rect = (x, y, w, h, col) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, col);
  };
  return { px, set, rect };
}

// ---------- drawing helpers (all inputs in tiles unless noted) ----------
function segmentTiles([x1, y1], [x2, y2]) {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  const out = [];
  for (let k = 0; k <= n; k++) {
    out.push([x1 + Math.round(((x2 - x1) * k) / (n || 1)), y1 + Math.round(((y2 - y1) * k) / (n || 1))]);
  }
  return out;
}
const taxiTiles = (t) => t.points.slice(1).flatMap((p, i) => segmentTiles(t.points[i], p));

function drawWorld(cv) {
  const { rect, set } = cv;
  const f = layout.fence;

  // ground: oil-palm plantation outside the fence, grass inside
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x >= f.x * T && x < (f.x + f.w) * T && y >= f.y * T && y < (f.y + f.h) * T;
      if (inside) set(x, y, C.grass);
      else set(x, y, (x % 6 === 0 && y % 6 === 3) || (x % 6 === 3 && y % 6 === 0) ? C.grass : C.forest);
    }
  }
  // fence: dotted steel line
  for (let x = f.x * T; x < (f.x + f.w) * T; x += 2) { set(x, f.y * T, C.steel); set(x, (f.y + f.h) * T - 1, C.steel); }
  for (let y = f.y * T; y < (f.y + f.h) * T; y += 2) { set(f.x * T, y, C.steel); set((f.x + f.w) * T - 1, y, C.steel); }

  // aprons
  for (const a of layout.aprons) rect(a.x * T, a.y * T, a.w * T, a.h * T, C.tarmac);

  // taxiway surfaces, then centrelines (so lines join cleanly at junctions)
  for (const t of layout.taxiways) for (const [x, y] of taxiTiles(t)) rect(x * T, y * T, T, T, C.tarmac);
  for (const t of layout.taxiways) {
    for (let s = 1; s < t.points.length; s++) {
      const [a, b] = [t.points[s - 1], t.points[s]];
      const pts = segmentTiles(a, b);
      for (let k = 0; k < pts.length - 1; k++) {
        const [x1, y1] = pts[k], [x2, y2] = pts[k + 1];
        for (let q = 0; q <= T; q++) {
          set(Math.round((x1 + (x2 - x1) * (q / T)) * T + 3), Math.round((y1 + (y2 - y1) * (q / T)) * T + 3), C.yellow);
        }
      }
    }
  }

  // runways
  for (const r of layout.runways) {
    const x0 = r.x * T, y0 = r.y * T, w = r.w * T, h = r.h * T;
    rect(x0, y0, w, h, C.asphalt);
    for (let x = x0 + 1; x < x0 + w - 1; x++) { set(x, y0 + 1, C.mist); set(x, y0 + h - 2, C.mist); } // edge lines
    for (let x = x0 + 16; x < x0 + w - 16; x++) if ((x - x0) % 10 < 6) set(x, y0 + h / 2 - 1, C.white); // centreline dashes
    for (const end of [x0 + 3, x0 + w - 7]) {                                // threshold "piano keys"
      for (const row of [3, 5, 9, 11]) for (let k = 0; k < 4; k++) set(end + k, y0 + row, C.white);
    }
    for (const aim of [x0 + 28, x0 + w - 34]) {                              // aiming point blocks
      rect(aim, y0 + 4, 6, 2, C.white); rect(aim, y0 + h - 6, 6, 2, C.white);
    }
  }

  // runway holding points: double yellow bar across the taxiway
  // (solid bar on the taxiway side, dashed bar on the runway side)
  for (const hp of layout.holdingPoints) {
    const rw = layout.runways.find((r) => r.id === hp.runway);
    const below = rw && hp.y >= rw.y + rw.h;
    const [solid, dashed] = below ? [2, 0] : [5, 7];
    for (let k = 0; k < T; k++) { set(hp.x * T + k, hp.y * T + solid, C.yellow); if (k % 2 === 0) set(hp.x * T + k, hp.y * T + dashed, C.yellow); }
  }

  // stands: lead-in line + white stop bar at the nose
  for (const s of layout.stands) {
    const x0 = s.x * T, y0 = s.y * T, w = s.w * T, h = s.h * T;
    const cx = x0 + Math.floor(w / 2), cy = y0 + Math.floor(h / 2);
    if (s.role === 'holding-spot') {
      for (let i = 0; i < w; i += 2) { set(x0 + i, y0 + 1, C.mist); set(x0 + i, y0 + h - 2, C.mist); }
      for (let j = 0; j < h; j += 2) { set(x0 + 1, y0 + j, C.mist); set(x0 + w - 2, y0 + j, C.mist); }
      continue;
    }
    if (s.nose === 'right' || s.nose === 'left') {
      for (let x = x0; x < x0 + w; x++) set(x, cy, C.yellow);
      const nx = s.nose === 'right' ? x0 + w - 2 : x0 + 1;
      for (let k = -2; k <= 2; k++) set(nx, cy + k, C.white);
    } else {
      for (let y = y0; y < y0 + h; y++) set(cx, y, C.yellow);
      const ny = s.nose === 'down' ? y0 + h - 2 : y0 + 1;
      for (let k = -2; k <= 2; k++) set(cx + k, ny, C.white);
    }
  }

  // buildings: shadow, fill, outline, roof highlight
  for (const b of layout.buildings) {
    const x0 = b.x * T, y0 = b.y * T, w = b.w * T, h = b.h * T;
    if (b.tower) {
      rect(x0 + 4, y0 + 6, 8, 10, C.slate); rect(x0 + 2, y0 + 1, 12, 6, C.ink);
      rect(x0 + 3, y0 + 2, 10, 3, C.cyan); set(x0 + 7, y0, C.red); set(x0 + 8, y0, C.red);
      continue;
    }
    if (b.bridge) { // sky bridge: aircraft taxi underneath it
      rect(x0, y0 + 2, w, h - 4, C.mist);
      for (let x = x0; x < x0 + w; x++) { set(x, y0 + 1, C.ink); set(x, y0 + h - 2, C.ink); }
      continue;
    }
    if (b.shape === 'x') {
      const cx = x0 + w / 2, cy = y0 + h / 2, arm = Math.min(w, h) / 2 + 10;
      for (let k = -arm; k <= arm; k++) for (let t = -3; t <= 3; t++) {
        set(Math.round(cx + k * 0.6 + t), Math.round(cy + k), C.sand);
        set(Math.round(cx - k * 0.6 + t), Math.round(cy + k), C.sand);
      }
      rect(cx - 6, cy - 6, 12, 12, C.sand);
      continue;
    }
    rect(x0 + 2, y0 + 2, w, h, C.slate);
    rect(x0, y0, w, h, C.sand);
    for (let x = x0; x < x0 + w; x++) { set(x, y0, C.ink); set(x, y0 + h - 1, C.ink); }
    for (let y = y0; y < y0 + h; y++) { set(x0, y, C.ink); set(x0 + w - 1, y, C.ink); }
    for (let x = x0 + 2; x < x0 + w - 2; x++) set(x, y0 + 2, C.white);
  }

  // jet bridges for contact stands
  for (const s of layout.stands) {
    if (!s.contact) continue;
    const cy = s.y * T + Math.floor((s.h * T) / 2), cx = s.x * T + Math.floor((s.w * T) / 2);
    if (s.nose === 'right') rect(s.x * T + s.w * T - 6, cy - 6, 6, 2, C.mist);
    if (s.nose === 'left') rect(s.x * T, cy - 6, 6, 2, C.mist);
    if (s.nose === 'down') rect(cx - 6, s.y * T + s.h * T - 6, 2, 6, C.mist);
    if (s.nose === 'up') rect(cx - 6, s.y * T, 2, 6, C.mist);
  }
}

// The tiles a lock covers. id = one unlock ("gates_ets"); null = every unlock at once (the MVP image).
function lockedTiles(id) {
  const locks = (f) => (id ? f.requires === id : !!f.requires);
  const tiles = new Set();
  const addRect = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tiles.add(`${i},${j}`); };
  for (const r of layout.runways) if (locks(r)) addRect(r.x, r.y, r.w, r.h);
  for (const a of layout.aprons) if (locks(a)) addRect(a.x, a.y, a.w, a.h);
  for (const s of layout.stands) if (locks(s)) addRect(s.x, s.y, s.w, s.h);
  for (const b of layout.buildings) if (locks(b)) addRect(b.x, b.y, b.w + 1, b.h + 1);
  for (const t of layout.taxiways) if (locks(t)) for (const [x, y] of taxiTiles(t)) tiles.add(`${x},${y}`);
  for (const hp of layout.holdingPoints) if (locks(hp)) tiles.add(`${hp.x},${hp.y}`);
  // keep tiles that belong to an always-open taxiway or runway bright
  for (const t of layout.taxiways) if (!t.requires) for (const [x, y] of taxiTiles(t)) tiles.delete(`${x},${y}`);
  for (const r of layout.runways) if (!r.requires) for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) tiles.delete(`${i},${j}`);
  return tiles;
}

// navy checkerboard dither over a set of tiles (stays inside the palette)
function ditherTiles(tiles, setPixel) {
  for (const key of tiles) {
    const [tx, ty] = key.split(',').map(Number);
    for (let y = ty * T; y < ty * T + T; y++) for (let x = tx * T; x < tx * T + T; x++) if ((x + y) % 2 === 0) setPixel(x, y);
  }
}

// a see-through overlay with just one lock's dither on it (RGBA)
function lockOverlay(id) {
  const px = new Uint8Array(W * H * 4); // all zero = fully transparent
  const [r, g, b] = rgb(C.navy);
  ditherTiles(lockedTiles(id), (x, y) => {
    const i = (y * W + x) * 4;
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
  });
  return px;
}

// ---------- PNG encoding ----------
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(px, channels = 3) { // 3 = RGB, 4 = RGBA
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = channels === 4 ? 6 : 2; // 8-bit RGB or RGBA
  const row = W * channels;
  const raw = Buffer.alloc((row + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (row + 1)] = 0; Buffer.from(px.buffer, y * row, row).copy(raw, y * (row + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- build the images ----------
mkdirSync(join(root, 'assets/map/locks'), { recursive: true });
const full = makeCanvas(); drawWorld(full);
writeFileSync(join(root, 'assets/map/klia-map.png'), encodePNG(full.px));
const mvp = makeCanvas(); drawWorld(mvp); ditherTiles(lockedTiles(null), (x, y) => mvp.set(x, y, C.navy));
writeFileSync(join(root, 'assets/map/klia-map-mvp.png'), encodePNG(mvp.px));
// one overlay per unlock id, for the game to draw over klia-map.png while that area is still shut
const ids = new Set();
for (const list of [layout.runways, layout.aprons, layout.stands, layout.buildings, layout.taxiways, layout.holdingPoints])
  for (const f of list) if (f.requires) ids.add(f.requires);
for (const id of ids) writeFileSync(join(root, `assets/map/locks/${id}.png`), encodePNG(lockOverlay(id), 4));
console.log(`Map written: ${W} x ${H} px (${layout.widthTiles} x ${layout.heightTiles} tiles) -> assets/map/klia-map.png, klia-map-mvp.png`);
console.log(`Lock overlays: ${[...ids].map((id) => `locks/${id}.png`).join(', ')}`);
