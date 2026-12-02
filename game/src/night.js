// night.js — the 28-night lunar calendar: moon phases, weather, market nights, and the season's favourite crop.
// The calendar is built once from the season seed so a season always plays out the same way.

import { SEASON_NIGHTS, MARKET_NIGHTS } from './config.js';
import { CROPS, favouriteFor } from './crops.js';

const PHASES = [
  'New Moon',
  'Waxing Crescent',
  'First Quarter',
  'Waxing Gibbous',
  'Full Moon',
  'Waning Gibbous',
  'Last Quarter',
  'Waning Crescent',
];

/** Small deterministic PRNG: the whole season is seeded, never random at run time. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function phaseIndex(night) {
  return Math.floor(((night - 1) * 8) / SEASON_NIGHTS) % 8;
}

export function phaseName(night) {
  return PHASES[phaseIndex(night)];
}

/** 0 = new moon, 0.5 = full moon: what the sky disc is drawn from. */
export function phaseFraction(night) {
  return ((night - 1) / SEASON_NIGHTS) % 1;
}

export function isMarketNight(night) {
  return MARKET_NIGHTS.includes(night);
}

export function marketNightsLeft(night) {
  return MARKET_NIGHTS.filter((n) => n >= night).length;
}

function weatherFor(random, night) {
  if (night === 1) return 'Clear';
  const roll = random();
  if (isMarketNight(night)) return roll < 0.55 ? 'Clear' : 'Dew';
  if (roll < 0.22) return 'Clear';
  if (roll < 0.48) return 'Dew';
  if (roll < 0.68) return 'Cloud';
  return 'Rain';
}

/** The season's calendar: one entry per night, from tonight to the last night. */
export function buildCalendar(seed) {
  const random = mulberry32(seed * 7919 + 13);
  const nights = [];
  for (let n = 1; n <= SEASON_NIGHTS; n++) {
    nights.push({
      n,
      phase: phaseIndex(n),
      phaseName: PHASES[phaseIndex(n)],
      weather: weatherFor(random, n),
      market: isMarketNight(n),
    });
  }
  return nights;
}

export function createSeason(seed) {
  const calendar = buildCalendar(seed);
  return {
    seed,
    calendar,
    favourite: favouriteFor(seed + 3),
    favouriteName: CROPS.find((c) => c.id === favouriteFor(seed + 3))?.name ?? 'Moon Carrot',
    night: 1,
    over: false,
  };
}

/** The sky's headline for the night the player is waking into. */
export function nightBanner(season) {
  const entry = season.calendar[season.night - 1];
  if (!entry) return 'THE SEASON IS OVER';
  const fav = season.favouriteName.toUpperCase();
  if (entry.market) return `MARKET NIGHT! ${fav} PAYS DOUBLE`;
  if (entry.weather === 'Rain') return 'RAIN FALLS — EVERY BED IS SOAKED';
  if (entry.phaseName === 'Full Moon') return 'FULL MOON — FIREFLIES ARE OUT';
  return 'MOONDEW FALLS — FIREFLIES ARE OUT';
}

export function weatherIconName(weather) {
  return { Clear: 'moon', Dew: 'drop', Rain: 'rain', Cloud: 'cloud' }[weather] || 'moon';
}

/** Contract deadlines: early crops, mid season and the last market. */
export const CONTRACT_TEMPLATES = [
  { id: 'c1', who: 'Old Marrow', cropId: 'pea', need: 5, by: 8, reward: 35 },
  { id: 'c2', who: 'The Moth Sisters', cropId: 'dewberry', need: 4, by: 18, reward: 60 },
  { id: 'c3', who: 'Festival Keeper', cropId: 'pumpkin', need: 2, by: 28, reward: 90 },
];

/** Festival crate order: what the village wants on the last night. */
export function festivalOrder(season) {
  const fav = CROPS.find((c) => c.id === season.favourite);
  const others = CROPS.filter((c) => c.id !== season.favourite);
  const pick = (i) => others[(season.seed + i) % others.length];
  const rows = [
    { cropId: fav.id, need: 3 },
    { cropId: pick(1).id, need: 4 },
    { cropId: pick(4).id, need: 2 },
  ];
  const unique = [];
  for (const row of rows) {
    if (!unique.some((r) => r.cropId === row.cropId)) unique.push({ ...row, delivered: 0 });
  }
  return { rows: unique, reward: 140 };
}
