// garden.js — the farm's whole state and every move the player can make: plant, water, harvest,
// sell, fill the festival crate, catch fireflies, shoo pests, and end the night.
// Drawing lives elsewhere; this file only changes numbers and says what happened.

import { BEDS, BED_RECTS, SEASON_NIGHTS, TOOLS } from './config.js';
import {
  CROPS, crop, isRipe, growthForNight, stageLabel, unitPrice, seedCost,
} from './crops.js';
import { createTank, waterBed, rainOn, overnightWeather } from './water.js';
import {
  createSeason, isMarketNight, CONTRACT_TEMPLATES, festivalOrder, mulberry32, nightBanner,
} from './night.js';

const PEST_LIFE = 24;

function emptyBasket() {
  return Object.fromEntries(CROPS.map((c) => [c.id, 0]));
}

function emptySeeds() {
  return Object.fromEntries(CROPS.map((c) => [c.id, 1]));
}

function makeFireflies(seed) {
  const random = mulberry32(seed + 99);
  const out = [];
  for (let i = 0; i < 11; i++) {
    out.push({
      x: 240 + random() * 730,
      y: 120 + random() * 430,
      vx: (random() - 0.5) * 14,
      vy: (random() - 0.5) * 10,
      phase: random() * Math.PI * 2,
      blink: 0.5 + random() * 0.5,
      bed: Math.floor(random() * BEDS),
    });
  }
  return out;
}

/** Fresh season. Everything the HUD shows hangs off this object. */
export function createGame(seed = 15) {
  const season = createSeason(seed);
  const game = {
    seed,
    season,
    night: 1,
    coins: 40,
    coinsEarned: 0,
    tank: createTank(),
    beds: BED_RECTS.map((rect, i) => ({
      index: i,
      x: rect.x + rect.w / 2,
      y: rect.y + rect.h / 2,
      crop: null,
      progress: 0,
      moisture: 55,
      lantern: false,
      pollinated: false,
      wateredTonight: false,
      sway: Math.random() * Math.PI * 2,
      plantedOn: 0,
    })),
    seeds: emptySeeds(),
    basket: emptyBasket(),
    harvested: 0,
    selectedCrop: 'pea',
    tool: 'seed',
    lanternsLeft: 4,
    fireflies: makeFireflies(seed),
    heldFirefly: false,
    pests: [],
    particles: [],
    toasts: [],
    log: [],
    contracts: CONTRACT_TEMPLATES.map((t) => ({ ...t, delivered: 0, done: false })),
    festival: festivalOrder(season),
    festivalComplete: false,
    ui: {
      title: true,
      market: false,
      festival: false,
      help: false,
      marketOrders: [],
      banner: '',
    },
    marketBonus: 0,
    time: 0,
    weatherNow: 'Clear',
    lastNightReport: null,
    stressed: 0,
  };
  game.season.night = game.night;
  game.ui.banner = nightBanner(season);
  game.ui.marketOrders = makeMarketOrders(game);
  game.log = ['A new season. The beds are yours. Click one to plant.'];
  return game;
}

function makeMarketOrders(game) {
  const pool = CROPS.filter((c) => c.price <= 34);
  const random = mulberry32(game.seed + 500);
  const who = ['Mossy the Hedgehog', 'Wick & Sons', 'Night Bakery', 'Lantern Guild'];
  return [0, 1, 2].map((i) => {
    const c = pool[Math.floor(random() * pool.length)];
    const need = 1 + Math.floor(random() * 3);
    return {
      id: `o${i}`,
      who: who[(i + game.seed) % who.length],
      cropId: c.id,
      need,
      reward: Math.round(unitPrice(c.id, game.season.favourite) * need * 0.8) + 8,
      filled: false,
    };
  }).filter((o, i, arr) => arr.findIndex((x) => x.cropId === o.cropId) === i);
}

export function toast(game, text, tone = 'plain') {
  game.toasts.push({ text, tone, life: 2.6, age: 0 });
  if (game.toasts.length > 4) game.toasts.shift();
  game.log.push(text);
  if (game.log.length > 8) game.log.shift();
}

export function selectCrop(game, cropId) {
  if (!crop(cropId)) return;
  game.selectedCrop = cropId;
  game.tool = 'seed';
  toast(game, `${crop(cropId).name} seeds in the pouch.`, 'calm');
}

export function selectTool(game, toolId) {
  if (!TOOLS.some((t) => t.id === toolId)) return;
  game.tool = toolId;
}

export function buySeed(game, cropId) {
  const c = crop(cropId);
  if (!c) return false;
  if (game.coins < c.seed) {
    toast(game, `Not enough coins for ${c.name} seed (${c.seed}c).`, 'warn');
    return false;
  }
  game.coins -= c.seed;
  game.seeds[cropId] += 1;
  return true;
}

/** Plant the chosen crop in a bed. An empty pouch buys a seed at the listed price first. */
export function plant(game, index, cropId = game.selectedCrop) {
  const bed = game.beds[index];
  const c = crop(cropId);
  if (!bed || !c) return false;
  if (game.season.over) return false;
  if (bed.crop) {
    toast(game, `${crop(bed.crop).name} is already growing here.`, 'calm');
    return false;
  }
  if (game.seeds[cropId] <= 0) {
    if (!buySeed(game, cropId)) return false;
    toast(game, `Bought one ${c.name} seed (${c.seed}c).`, 'calm');
  }
  game.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.progress = 0;
  bed.plantedOn = game.night;
  bed.pollinated = false;
  game.selectedCrop = cropId;
  spawnParticles(game, index, c.leaf, 10);
  toast(game, `Planted ${c.name} — ${c.nights} nights to ripe.`, 'good');
  return true;
}

export function water(game, index) {
  const bed = game.beds[index];
  if (!bed) return false;
  const res = waterBed(game, bed);
  toast(game, res.note, res.ok ? 'calm' : 'warn');
  if (res.ok) {
    spawnParticles(game, index, '#8fd3ff', 8);
    return true;
  }
  return false;
}

/** Pick a ripe bed into the harvest basket. */
export function harvest(game, index) {
  const bed = game.beds[index];
  if (!bed || !bed.crop) return false;
  if (!isRipe(bed)) {
    toast(game, `Not ripe yet — ${stageLabel(bed)} nights grown.`, 'calm');
    return false;
  }
  const c = crop(bed.crop);
  game.basket[bed.crop] += 1;
  game.harvested += 1;
  spawnParticles(game, index, c.fruit, 12);
  for (const contract of game.contracts) {
    if (contract.done || contract.cropId !== bed.crop) continue;
    if (game.night > contract.by) continue;
    contract.delivered += 1;
    if (contract.delivered >= contract.need) {
      contract.done = true;
      contract.delivered = contract.need;
      game.coins += contract.reward;
      game.coinsEarned += contract.reward;
      toast(game, `Contract kept for ${contract.who}: +${contract.reward}c`, 'good');
    }
  }
  bed.crop = null;
  bed.progress = 0;
  bed.pollinated = false;
  toast(game, `Harvested ${c.name}. Basket: ${basketCount(game)}.`, 'good');
  return true;
}

export function basketCount(game) {
  return Object.values(game.basket).reduce((a, b) => a + b, 0);
}

export function basketValue(game) {
  return Object.entries(game.basket).reduce(
    (sum, [id, n]) => sum + n * unitPrice(id, game.season.favourite, game.marketBonus),
    0,
  );
}

export function sellAll(game) {
  const n = basketCount(game);
  if (n === 0) {
    toast(game, 'The harvest basket is empty.', 'calm');
    return 0;
  }
  const value = basketValue(game);
  game.coins += value;
  game.coinsEarned += value;
  game.basket = emptyBasket();
  toast(game, `Sold ${n} crop${n === 1 ? '' : 's'} for ${value} coins.`, 'good');
  return value;
}

/** Put the festival crate's requirements in from the basket. */
export function fillCrate(game) {
  if (game.festivalComplete) {
    toast(game, 'The festival crate is already full.', 'calm');
    return false;
  }
  let moved = 0;
  for (const row of game.festival.rows) {
    const have = game.basket[row.cropId] || 0;
    const want = row.need - row.delivered;
    const take = Math.min(have, want);
    if (take > 0) {
      game.basket[row.cropId] -= take;
      row.delivered += take;
      moved += take;
    }
  }
  game.festivalComplete = game.festival.rows.every((r) => r.delivered >= r.need);
  if (moved === 0) {
    toast(game, 'The crate still needs the crops listed on the right.', 'calm');
    return false;
  }
  if (game.festivalComplete) {
    game.coins += game.festival.reward;
    game.coinsEarned += game.festival.reward;
    toast(game, `FESTIVAL CRATE FILLED! +${game.festival.reward}c`, 'good');
  } else {
    toast(game, `Packed ${moved} crop${moved === 1 ? '' : 's'} into the festival crate.`, 'good');
  }
  return true;
}

export function fulfilOrder(game, orderId) {
  const order = game.ui.marketOrders.find((o) => o.id === orderId);
  if (!order || order.filled) return false;
  if (!isMarketNight(game.night)) {
    toast(game, 'The stall opens on Market Night.', 'calm');
    return false;
  }
  if ((game.basket[order.cropId] || 0) < order.need) {
    toast(game, `${order.who} needs ${order.need}× ${crop(order.cropId).name}.`, 'warn');
    return false;
  }
  game.basket[order.cropId] -= order.need;
  game.coins += order.reward;
  game.coinsEarned += order.reward;
  order.filled = true;
  toast(game, `${order.who} paid ${order.reward}c.`, 'good');
  return true;
}

export function catchFirefly(game, x, y) {
  let best = null;
  let bestD = 30 * 30;
  for (let i = 0; i < game.fireflies.length; i++) {
    const f = game.fireflies[i];
    const d = (f.x - x) ** 2 + (f.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best === null) return false;
  game.fireflies.splice(best, 1);
  game.heldFirefly = true;
  toast(game, 'A firefly in the net — release it over a bed.', 'good');
  return true;
}

export function releaseFirefly(game, index) {
  if (!game.heldFirefly) return false;
  const bed = game.beds[index];
  if (!bed) return false;
  game.heldFirefly = false;
  game.fireflies.push({
    x: 240 + (index % 4) * 196 + 84,
    y: 100 + Math.floor(index / 4) * 178 + 60,
    vx: (Math.random() - 0.5) * 20,
    vy: (Math.random() - 0.5) * 14,
    phase: Math.random() * 6,
    blink: 0.8,
    bed: index,
  });
  const boosted = [index];
  for (let i = 0; i < BEDS; i++) {
    const ra = Math.floor(i / 4);
    const ca = i % 4;
    const rb = Math.floor(index / 4);
    const cb = index % 4;
    if (Math.abs(ra - rb) + Math.abs(ca - cb) === 1) boosted.push(i);
  }
  for (const i of boosted) {
    const b = game.beds[i];
    if (b.crop && !isRipe(b)) b.progress = Math.min(crop(b.crop).nights, b.progress + 0.4);
    game.beds[i].pollinated = true;
  }
  spawnParticles(game, index, '#ffe9a3', 18);
  toast(game, 'Firefly released — this bed and its neighbours grow tonight.', 'good');
  return true;
}

export function useLantern(game, index) {
  const bed = game.beds[index];
  if (!bed) return false;
  if (bed.lantern) {
    bed.lantern = false;
    game.lanternsLeft += 1;
    toast(game, 'Lantern taken down.', 'calm');
    return true;
  }
  if (game.lanternsLeft <= 0) {
    toast(game, 'All four lanterns are already hanging.', 'warn');
    return false;
  }
  if (!bed.crop) {
    toast(game, 'Hang lanterns over a growing bed.', 'calm');
    return false;
  }
  bed.lantern = true;
  game.lanternsLeft -= 1;
  spawnParticles(game, index, '#ffc861', 10);
  toast(game, 'Lantern hung — this bed grows 20% faster.', 'good');
  return true;
}

export function clearBed(game, index) {
  const bed = game.beds[index];
  if (!bed || !bed.crop) return false;
  bed.crop = null;
  bed.progress = 0;
  bed.pollinated = false;
  bed.lantern = false;
  toast(game, 'Bed cleared and turned over.', 'calm');
  return true;
}

export function shooPest(game, index) {
  const i = game.pests.findIndex((p) => p.bed === index);
  if (i < 0) return false;
  const pest = game.pests[i];
  game.pests.splice(i, 1);
  spawnParticles(game, index, pest.type === 'slug' ? '#c9e38a' : '#e0c9ff', 8);
  toast(game, pest.type === 'slug' ? 'Slug shooed off the bed.' : 'Moth flapped away empty-handed.', 'calm');
  return true;
}

export function spawnParticles(game, index, color, count) {
  const bed = game.beds[index];
  if (!bed) return;
  const cx = bed.x ?? 300;
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: cx, y: 300,
      vx: (Math.random() - 0.5) * 90,
      vy: -40 - Math.random() * 90,
      life: 0.8 + Math.random() * 0.6,
      age: 0,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

function placePests(game) {
  if (game.night < 3) return;
  const growing = [];
  const ripe = [];
  for (let i = 0; i < game.beds.length; i++) {
    const bed = game.beds[i];
    if (!bed.crop) continue;
    if (isRipe(bed)) ripe.push(i);
    else growing.push(i);
  }
  game.pests = [];
  if (growing.length && Math.random() < 0.85) {
    const bed = growing[Math.floor(Math.random() * growing.length)];
    game.pests.push({ type: 'slug', bed, life: PEST_LIFE, timer: PEST_LIFE });
  }
  if (ripe.length && Math.random() < 0.7) {
    const bed = ripe[Math.floor(Math.random() * ripe.length)];
    game.pests.push({ type: 'moth', bed, life: PEST_LIFE, timer: PEST_LIFE });
  }
  if (growing.length > 4 && Math.random() < 0.35) {
    const bed = growing[Math.floor(Math.random() * growing.length)];
    if (!game.pests.some((p) => p.bed === bed)) {
      game.pests.push({ type: 'slug', bed, life: PEST_LIFE, timer: PEST_LIFE });
    }
  }
}

function pestStrikes(game, pest) {
  const bed = game.beds[pest.bed];
  if (!bed) return;
  if (pest.type === 'slug') {
    if (bed.crop && !isRipe(bed)) {
      bed.progress = Math.max(0, bed.progress - 0.65);
      spawnParticles(game, pest.bed, '#9fbf6a', 6);
      toast(game, 'A slug chewed a night out of a bed.', 'warn');
    }
  } else if (bed.crop && isRipe(bed)) {
    toast(game, `A moth stole a ripe ${crop(bed.crop).name}.`, 'warn');
    bed.crop = null;
    bed.progress = 0;
    bed.pollinated = false;
  }
}

export function eligibleBeds(game) {
  return game.beds.map((b, i) => (b.crop ? i : -1)).filter((i) => i >= 0);
}

/**
 * End the night: growth lands, pests that were left alone strike, weather rolls in,
 * and the calendar moves on. Returns a short report for the banner.
 */
export function endNight(game) {
  if (game.season.over) return null;
  const grown = [];
  for (let i = 0; i < game.beds.length; i++) {
    const bed = game.beds[i];
    if (!bed.crop) continue;
    const fireflyHere = game.fireflies.some(
      (f) => Math.hypot(f.x - (240 + (i % 4) * 196 + 84), f.y - (100 + Math.floor(i / 4) * 178 + 60)) < 92,
    );
    const gain = growthForNight(bed, {
      moisture: bed.moisture,
      lantern: bed.lantern,
      pollinated: bed.pollinated || fireflyHere,
    });
    if (gain > 0) {
      bed.progress = Math.min(crop(bed.crop).nights, bed.progress + gain);
      grown.push(i);
    }
    bed.pollinated = false;
  }
  // A pest left alone long enough strikes tonight; one that was just spotted slinks off at dawn.
  for (const pest of game.pests) if (pest.timer < 8) pestStrikes(game, pest);
  game.pests = [];

  const ended = game.night;
  if (game.night >= SEASON_NIGHTS) {
    finishSeason(game);
    return { night: ended, over: true };
  }
  game.night += 1;
  game.season.night = game.night;
  game.weatherNow = game.season.calendar[game.night - 1].weather;
  const notes = overnightWeather(game, game.weatherNow);
  game.marketBonus = isMarketNight(game.night) ? 0.25 : 0;
  game.ui.marketOrders = makeMarketOrders(game);
  game.ui.banner = nightBanner(game.season);
  for (const c of CROPS) game.seeds[c.id] += 1;
  placePests(game);
  const ripeNow = game.beds.filter((b) => b.crop && isRipe(b)).length;
  const report = [
    `Night ${game.night} of ${SEASON_NIGHTS}.`,
    grown.length ? `${grown.length} bed${grown.length === 1 ? '' : 's'} grew overnight.` : 'No bed grew overnight.',
    ripeNow ? `${ripeNow} crop${ripeNow === 1 ? '' : 's'} ready to harvest.` : '',
    ...notes,
  ].filter(Boolean).join(' ');
  game.lastNightReport = report;
  toast(game, report, 'night');
  if (isMarketNight(game.night)) {
    game.ui.market = true;
    toast(game, 'MARKET NIGHT — the stall is open.', 'good');
  }
  return { night: game.night, report };
}

function finishSeason(game) {
  game.season.over = true;
  const contractsDone = game.contracts.filter((c) => c.done).length;
  const crate = game.festivalComplete
    ? 1
    : game.festival.rows.reduce((s, r) => s + r.delivered, 0)
      / game.festival.rows.reduce((s, r) => s + r.need, 0);
  let stars = 1;
  if (contractsDone >= 1) stars += 1;
  if (contractsDone >= 2) stars += 1;
  if (contractsDone >= 3) stars += 1;
  if (game.festivalComplete) stars = Math.min(5, stars + 1);
  game.results = {
    stars,
    coins: game.coins,
    earned: game.coinsEarned,
    harvested: game.harvested,
    contractsDone,
    contracts: game.contracts.length,
    crate: Math.round(crate * 100),
    favourite: game.season.favouriteName,
    festivalComplete: game.festivalComplete,
  };
  game.ui.festival = true;
  game.ui.market = false;
  toast(game, 'The season closes. The festival lanterns are lit.', 'good');
}

export function tick(game, dt) {
  game.time += dt;
  const g = { x: 204, y: 72, w: 812, h: 568 };
  for (const f of game.fireflies) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.phase += dt * 2.2;
    if (f.x < g.x + 20 || f.x > g.x + g.w - 20) f.vx *= -1;
    if (f.y < g.y + 30 || f.y > g.y + g.h - 30) f.vy *= -1;
    if (Math.random() < dt * 0.12) {
      f.vx = (Math.random() - 0.5) * 22;
      f.vy = (Math.random() - 0.5) * 15;
    }
  }
  for (let i = game.pests.length - 1; i >= 0; i--) {
    const pest = game.pests[i];
    pest.timer -= dt;
    if (pest.timer <= 0) {
      pestStrikes(game, pest);
      game.pests.splice(i, 1);
    }
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    if (p.age >= p.life) game.particles.splice(i, 1);
  }
  for (let i = game.toasts.length - 1; i >= 0; i--) {
    game.toasts[i].age += dt;
    if (game.toasts[i].age > game.toasts[i].life) game.toasts.splice(i, 1);
  }
}

export function bedStatus(game, bed) {
  if (!bed.crop) return 'EMPTY';
  if (isRipe(bed)) return 'RIPE';
  return stageLabel(bed);
}

export function seasonProgress(game) {
  return Math.min(1, game.night / SEASON_NIGHTS);
}
