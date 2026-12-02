// config.js — the farm's fixed facts: stage size, palette, board layout and the six tools.
// Everything that draws or lays out reads its numbers from here.

export const W = 1280;
export const H = 720;

export const SEASON_NIGHTS = 28;
export const MARKET_NIGHTS = [7, 14, 21, 28];
export const FESTIVAL_NIGHT = 28;

export const PALETTE = {
  skyTop: '#070b22',
  skyMid: '#111740',
  skyLow: '#1b2454',
  meadowFar: '#0e2030',
  meadowNear: '#0f2a22',
  grass: '#14382a',
  grassLight: '#1b4a34',
  grassDark: '#0d2a20',
  soil: '#3a2a20',
  soilLight: '#4c3826',
  soilWet: '#2b1e18',
  ink: '#f4ecd8',
  inkDim: '#b9b39f',
  amber: '#ffc861',
  amberSoft: '#ffe3a0',
  amberDeep: '#e89a3c',
  indigo: '#161d47',
  panel: 'rgba(9, 14, 36, 0.82)',
  panelEdge: 'rgba(255, 200, 97, 0.22)',
  green: '#7ddc8a',
  red: '#ff8a7a',
  blue: '#8fd3ff',
  firefly: '#ffe9a3',
  moon: '#eef2ff',
  shadow: 'rgba(0, 0, 0, 0.45)',
};

export const LAYOUT = {
  topH: 72,
  leftW: 204,
  rightW: 264,
  botH: 80,
  garden: { x: 204, y: 72, w: W - 204 - 264, h: H - 72 - 80 },
  bed: { w: 168, h: 148, gapX: 28, gapY: 24, padX: 28, padY: 40 },
  seeds: { x: 8, y: 78, w: 188, rowH: 64 },
  calendar: { x: W - 256, y: 96, cell: 32, cols: 7 },
  goals: { x: W - 256, y: 254, w: 248 },
  basket: { x: W - 256, y: 454, w: 248 },
  toolbar: { x: 20, y: 648, h: 56, w: 106, gap: 7 },
};

/** The twelve beds, row by row, in garden space. Index 0 is the top-left bed. */
export function bedRects() {
  const g = LAYOUT.garden;
  const b = LAYOUT.bed;
  const out = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      out.push({
        x: g.x + b.padX + col * (b.w + b.gapX),
        y: g.y + b.padY + row * (b.h + b.gapY),
        w: b.w,
        h: b.h,
      });
    }
  }
  return out;
}

export const BED_RECTS = bedRects();

export const BEDS = BED_RECTS.length;

/** A bed is adjacent when it shares an edge with another (row or column neighbours). */
export function areAdjacent(a, b) {
  const ra = Math.floor(a / 4);
  const ca = a % 4;
  const rb = Math.floor(b / 4);
  const cb = b % 4;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}

export const TOOLS = [
  { id: 'can', name: 'Watering Can', hint: 'Water a bed (costs 4 L)' },
  { id: 'seed', name: 'Seed Pouch', hint: 'Plant the chosen seed' },
  { id: 'trowel', name: 'Trowel', hint: 'Clear a bed' },
  { id: 'lantern', name: 'Lantern', hint: 'Hang a lantern: +20% growth' },
  { id: 'net', name: 'Net', hint: 'Catch fireflies, release on a bed' },
  { id: 'harvest', name: 'Harvest', hint: 'Pick a ripe crop' },
];

export const SOIL = {
  soak: 70,
  damp: 35,
  waterUse: 4,
  tankMax: 60,
  tankStart: 34,
  drain: 26,
};

export const WEATHER = ['Clear', 'Dew', 'Rain', 'Cloud'];

export const UI_TEXT = {
  title: 'FIREFLY FARM',
  subtitle: 'A Night Garden Lit by Fireflies',
};
