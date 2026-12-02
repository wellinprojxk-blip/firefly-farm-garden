// water.js — the dew tank, each bed's soil moisture, and what a night of weather does to both.
// Water carries over between days: the tank refills with dew, the soil dries out, rain does it for free.

import { SOIL } from './config.js';
import { soilLabel } from './crops.js';

export function createTank() {
  return { dew: SOIL.tankStart, capacity: SOIL.tankMax };
}

export function litresPerWatering() {
  return SOIL.waterUse;
}

/** Water one bed: soaks the soil to full and spends litres from the tank. */
export function waterBed(game, bed) {
  if (bed.moisture >= 96) return { ok: false, note: 'That bed is already soaked.' };
  if (game.tank.dew < SOIL.waterUse) return { ok: false, note: 'Dew Tank is empty — end the night to gather more.' };
  game.tank.dew -= SOIL.waterUse;
  bed.moisture = 100;
  bed.wateredTonight = true;
  return { ok: true, note: 'Watered — SOAKED soil.' };
}

/** Rain soaks every bed in the garden, free of charge. */
export function rainOn(game) {
  for (const bed of game.beds) {
    bed.moisture = 100;
    bed.wateredTonight = true;
  }
}

/** Weather landing on the garden at nightfall, before the next day's work. */
export function overnightWeather(game, weather) {
  const tank = game.tank;
  const notes = [];
  const drain = { Clear: 32, Dew: 20, Rain: 0, Cloud: 16 }[weather] ?? 26;
  for (const bed of game.beds) {
    bed.moisture = Math.max(0, bed.moisture - drain);
    if (weather === 'Rain') bed.moisture = 100;
    bed.wateredTonight = false;
  }
  const dewGain = { Clear: 7, Dew: 14, Rain: 9, Cloud: 10 }[weather] ?? 8;
  tank.dew = Math.min(tank.capacity, tank.dew + dewGain);
  if (weather === 'Rain') {
    notes.push('Rain soaked every bed for free.');
  } else if (weather === 'Dew') {
    notes.push(`Heavy dew: +${dewGain} L in the tank, soil holds its water.`);
  } else {
    notes.push(`Dew gathered overnight: +${dewGain} L.`);
  }
  return notes;
}

export function soilStatus(bed) {
  return soilLabel(bed.moisture);
}

export function tankPercent(game) {
  return Math.max(0, Math.min(1, game.tank.dew / game.tank.capacity));
}
