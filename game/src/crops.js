// crops.js — the six night crops and everything about how they grow, ripen and pay.
// A crop's shape is drawn by render.js from the `art` key; this file only knows schedules and values.

export const CROPS = [
  {
    id: 'pea', name: 'Sprout Pea', short: 'PEA', nights: 2, seed: 4, price: 12,
    art: 'pea', leaf: '#8fe07a', leafDeep: '#3f8f4a', fruit: '#c8f08a', accent: '#f2ffd0',
    blurb: 'Quick and bright. Two nights to a pod.',
  },
  {
    id: 'carrot', name: 'Moon Carrot', short: 'CARROT', nights: 3, seed: 7, price: 20,
    art: 'carrot', leaf: '#77d59a', leafDeep: '#357d55', fruit: '#ff9f4a', accent: '#ffd29a',
    blurb: 'Pulls moonlight down into the soil.',
  },
  {
    id: 'dewberry', name: 'Dewberry', short: 'DEWBERRY', nights: 4, seed: 9, price: 28,
    art: 'dewberry', leaf: '#6fc48f', leafDeep: '#2f7350', fruit: '#7fb7ff', accent: '#d6e9ff',
    blurb: 'Sweet with the night dew on it.',
  },
  {
    id: 'glowberry', name: 'Glowberry', short: 'GLOWBERRY', nights: 4, seed: 11, price: 34,
    art: 'glowberry', leaf: '#5fbfa0', leafDeep: '#2a6e5e', fruit: '#7ff7d4', accent: '#e2fff8',
    blurb: 'Berries that light the row they grow in.',
  },
  {
    id: 'pumpkin', name: 'Star Pumpkin', short: 'PUMPKIN', nights: 5, seed: 16, price: 52,
    art: 'pumpkin', leaf: '#63b06a', leafDeep: '#2c6b3a', fruit: '#ffa640', accent: '#ffe3a0',
    blurb: 'Slow, heavy, and worth the wait.',
  },
  {
    id: 'melon', name: 'Moon Melon', short: 'MELON', nights: 5, seed: 20, price: 64,
    art: 'melon', leaf: '#6bbd8a', leafDeep: '#2b6b52', fruit: '#d9e8c8', accent: '#f6ffef',
    blurb: 'A pale melon that swells only at full moon.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export function crop(id) {
  return CROP_BY_ID[id] || null;
}

/** The season's favourite: chosen from the season seed, pays double all season. */
export function favouriteFor(seed) {
  const n = Math.abs(Math.floor(seed)) % CROPS.length;
  return CROPS[n].id;
}

export function isRipe(bed) {
  if (!bed.crop) return false;
  return bed.progress >= crop(bed.crop).nights - 1e-6;
}

/**
 * What a night does to a planted bed.
 * Soaked soil grows fullest, dry soil barely moves; a lantern and a firefly visit add to it.
 */
export function growthForNight(bed, { moisture, lantern, pollinated }) {
  if (!bed.crop || isRipe(bed)) return 0;
  let factor = 0.45;
  if (moisture >= 70) factor = 1.25;
  else if (moisture >= 35) factor = 1;
  if (lantern) factor += 0.2;
  if (pollinated) factor += 0.35;
  return factor;
}

/** "1/4" — how many nights of growth the bed has banked, and how many it needs. */
export function stageLabel(bed) {
  if (!bed.crop) return '';
  const c = crop(bed.crop);
  const done = Math.min(c.nights, Math.max(1, Math.ceil(bed.progress + 0.0001)));
  return `${done}/${c.nights}`;
}

/** 0..1 drawing progress for the crop sprite. */
export function stageFraction(bed) {
  if (!bed.crop) return 0;
  return Math.max(0, Math.min(1, bed.progress / crop(bed.crop).nights));
}

export function soilLabel(moisture) {
  if (moisture >= 70) return 'SOAKED';
  if (moisture >= 35) return 'DAMP';
  return 'DRY';
}

/** Coins for one basket unit, doubled when it is the season's favourite. */
export function unitPrice(cropId, favouriteId, marketBonus = 0) {
  const c = crop(cropId);
  if (!c) return 0;
  const fav = cropId === favouriteId ? 2 : 1;
  return Math.round(c.price * fav * (1 + marketBonus));
}

export function seedCost(cropId) {
  const c = crop(cropId);
  return c ? c.seed : 0;
}
