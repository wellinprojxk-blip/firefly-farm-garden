// shots.js — the four staged tableaux the screenshots are taken from, chosen with ?shot=.
// Each one builds a real game state (never an image); the game then draws and plays it normally.

import { crop, isRipe } from './crops.js';
import { CROPS } from './crops.js';
import { isMarketNight, nightBanner } from './night.js';
import { settlePositions } from './render.js';

/** Put a crop in a bed at a chosen fraction of ripeness. */
function sow(game, index, cropId, fraction, { lantern = false, moisture = 72 } = {}) {
  const bed = game.beds[index];
  if (!bed) return;
  const c = crop(cropId);
  bed.crop = cropId;
  bed.progress = c.nights * Math.max(0, Math.min(1, fraction));
  bed.moisture = moisture;
  bed.lantern = lantern;
  bed.pollinated = false;
  bed.plantedOn = 0;
}

function clearAll(game) {
  for (const bed of game.beds) {
    bed.crop = null;
    bed.progress = 0;
    bed.lantern = false;
    bed.pollinated = false;
    bed.moisture = 55;
  }
  game.basket = Object.fromEntries(CROPS.map((c) => [c.id, 0]));
  game.pests = [];
  game.particles = [];
  game.toasts = [];
  game.ui.marketOrders = [];
}

/** Give the market stall its orders without needing the random generator. */
function setOrders(game) {
  game.ui.marketOrders = [
    { id: 'o0', who: 'Mossy the Hedgehog', cropId: 'dewberry', need: 2, reward: 50, filled: false },
    { id: 'o1', who: 'Night Bakery', cropId: 'glowberry', need: 3, reward: 96, filled: false },
    { id: 'o2', who: 'Lantern Guild', cropId: 'pea', need: 3, reward: 44, filled: true },
  ];
}

export function applyShot(game, name, view) {
  clearAll(game);
  if (!name) return game;

  if (name === 'garden') {
    game.night = 12;
    game.weatherNow = 'Dew';
    game.coins = 186;
    game.coinsEarned = 248;
    game.harvested = 9;
    game.tank.dew = 29;
    game.lanternsLeft = 2;
    game.seeds = { pea: 3, carrot: 2, dewberry: 2, glowberry: 1, pumpkin: 1, melon: 2 };
    game.season.favourite = 'glowberry';
    game.season.favouriteName = 'Glowberry';

    sow(game, 0, 'glowberry', 1.0, { moisture: 84 });
    sow(game, 1, 'pumpkin', 0.62, { lantern: true, moisture: 100 });
    sow(game, 2, 'carrot', 0.72, { moisture: 61 });
    sow(game, 3, 'pea', 1.0, { moisture: 95 });
    sow(game, 4, 'dewberry', 0.52, { moisture: 100 });
    sow(game, 5, 'melon', 0.2, { moisture: 30 });
    sow(game, 6, 'melon', 0.82, { lantern: true, moisture: 88 });
    sow(game, 7, 'glowberry', 0.38, { moisture: 100 });
    sow(game, 8, 'dewberry', 1.0, { moisture: 72 });
    sow(game, 9, 'pumpkin', 0.45, { moisture: 44 });
    sow(game, 10, 'carrot', 0.28, { moisture: 100 });
    sow(game, 11, 'pea', 0.55, { moisture: 68 });

    game.basket = { pea: 2, carrot: 1, dewberry: 2, glowberry: 3, pumpkin: 0, melon: 0 };
    game.contracts[0].delivered = 4;
    game.contracts[1].delivered = 2;
    game.contracts[2].delivered = 1;
    game.festival.rows[0].delivered = 2;
    game.festival.rows[1].delivered = 1;
    game.tool = 'can';
    game.selectedCrop = 'glowberry';
    game.ui.title = false;
    game.pests = [{ type: 'moth', bed: 0, life: 24, timer: 14 }];
  } else if (name === 'title') {
    game.night = 4;
    game.weatherNow = 'Dew';
    game.coins = 74;
    game.tank.dew = 31;
    game.seeds = { pea: 2, carrot: 2, dewberry: 1, glowberry: 1, pumpkin: 1, melon: 1 };
    sow(game, 3, 'glowberry', 0.55);
    sow(game, 4, 'pea', 1.0);
    sow(game, 7, 'dewberry', 0.35);
    sow(game, 8, 'carrot', 0.66);
    game.basket = { pea: 1, carrot: 0, dewberry: 0, glowberry: 0, pumpkin: 0, melon: 0 };
    game.tool = 'seed';
    game.ui.title = true;
  } else if (name === 'festival') {
    game.night = 28;
    game.weatherNow = 'Clear';
    game.coins = 268;
    game.coinsEarned = 402;
    game.harvested = 34;
    game.tank.dew = 41;
    game.contracts.forEach((c) => { c.delivered = c.need; c.done = true; });
    game.festival.rows.forEach((r) => { r.delivered = r.need; });
    game.festivalComplete = true;
    game.results = {
      stars: 5,
      coins: 268,
      earned: 402,
      harvested: 34,
      contractsDone: 3,
      contracts: 3,
      crate: 100,
      favourite: game.season.favouriteName,
      festivalComplete: true,
    };
    sow(game, 0, 'pumpkin', 1.0);
    sow(game, 1, 'melon', 1.0);
    sow(game, 4, 'glowberry', 0.9);
    sow(game, 5, 'carrot', 1.0);
    sow(game, 8, 'dewberry', 0.7);
    sow(game, 9, 'pea', 1.0);
    game.basket = { pea: 0, carrot: 0, dewberry: 0, glowberry: 0, pumpkin: 0, melon: 0 };
    game.season.over = true;
    game.ui.festival = true;
    game.ui.title = false;
    game.ui.market = false;
  } else if (name === 'market') {
    game.night = 14;
    game.weatherNow = 'Clear';
    game.coins = 212;
    game.coinsEarned = 316;
    game.harvested = 18;
    game.tank.dew = 38;
    game.marketBonus = 0.25;
    game.seeds = { pea: 2, carrot: 1, dewberry: 2, glowberry: 1, pumpkin: 1, melon: 0 };
    sow(game, 0, 'glowberry', 1.0);
    sow(game, 1, 'dewberry', 0.8);
    sow(game, 4, 'pumpkin', 0.5);
    sow(game, 5, 'carrot', 0.66);
    sow(game, 9, 'pea', 1.0);
    game.basket = { pea: 3, carrot: 2, dewberry: 2, glowberry: 3, pumpkin: 1, melon: 1 };
    setOrders(game);
    game.tool = 'harvest';
    game.contracts[0].delivered = 3;
    game.contracts[1].delivered = 2;
    game.festival.rows[0].delivered = 1;
    game.ui.market = true;
    game.ui.title = false;
  }

  game.season.night = game.night;
  game.ui.banner = nightBanner(game.season);

  if (view) {
    view.hoverBed = null;
    view.mouse = { x: 640, y: 420 };
  }
  if (isMarketNight(game.night) && name !== 'market') {
    game.ui.market = false;
  }
  settlePositions(game);
  return game;
}
