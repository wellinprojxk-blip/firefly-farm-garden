// hud.js — every panel around the beds: coins, calendar, dew tank, seeds, goals, basket,
// toolbar, and the title / market / festival overlays. Draws and registers click regions.

import { W, H, PALETTE, LAYOUT, TOOLS, SEASON_NIGHTS, UI_TEXT } from './config.js';
import { CROPS, crop, unitPrice, isRipe, stageLabel } from './crops.js';
import { phaseName, isMarketNight, weatherIconName } from './night.js';
import { basketCount, basketValue } from './garden.js';
import { tankPercent } from './water.js';
import { drawMoonDisc, drawCropIcon } from './render.js';

const HITS = [];
const FONT = 'ui-sans-serif, "Avenir Next", "Segoe UI", system-ui, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
const TAU = Math.PI * 2;

function hit(x, y, w, h, action) {
  HITS.push({ x, y, w, h, action });
}

export function hitTest(x, y) {
  for (let i = HITS.length - 1; i >= 0; i--) {
    const r = HITS[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.action;
  }
  return null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, { size = 9, color = PALETTE.inkDim, align = 'left', spacing = 1.4, weight = 700 } = {}) {
  ctx.font = `${weight} ${size}px ${MONO}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function text(ctx, str, x, y, { size = 13, color = PALETTE.ink, align = 'left', weight = 500, family = FONT, baseline = 'alphabetic' } = {}) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function cropCountFor(game, id) {
  return game.basket[id] || 0;
}

export function drawWeatherIcon(ctx, kind, x, y, size, color = PALETTE.ink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.4, size * 0.1);
  if (kind === 'moon') {
    drawMoonDisc(ctx, 0, 0, size * 0.5, 0.42);
  } else if (kind === 'drop') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.5);
    ctx.quadraticCurveTo(size * 0.42, size * 0.1, 0, size * 0.48);
    ctx.quadraticCurveTo(-size * 0.42, size * 0.1, 0, -size * 0.5);
    ctx.fillStyle = PALETTE.blue;
    ctx.fill();
  } else if (kind === 'rain') {
    ctx.fillStyle = '#9fb6d8';
    ctx.beginPath();
    ctx.ellipse(-size * 0.1, -size * 0.15, size * 0.45, size * 0.25, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PALETTE.blue;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * size * 0.24, size * 0.1);
      ctx.lineTo(i * size * 0.24 - size * 0.05, size * 0.42);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#93a0bb';
    ctx.beginPath();
    ctx.ellipse(-size * 0.12, -size * 0.06, size * 0.32, size * 0.24, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(size * 0.18, -size * 0.02, size * 0.26, size * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillRect(-size * 0.3, -size * 0.06, size * 0.55, size * 0.15);
  }
  ctx.restore();
}

function button(ctx, rect, caption, { active = false, tone = 'plain', small = false } = {}) {
  const { x, y, w, h } = rect;
  const base = tone === 'amber' ? PALETTE.amberDeep : tone === 'green' ? '#2f6b48' : '#1a2348';
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, active ? '#35507a' : base);
  g.addColorStop(1, tone === 'amber' ? '#b97526' : tone === 'green' ? '#1d472f' : '#111834');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = active ? PALETTE.amber : 'rgba(255, 220, 160, 0.22)';
  ctx.lineWidth = active ? 2 : 1;
  ctx.stroke();
  text(ctx, caption, x + w / 2, y + h / 2 + (small ? 1 : 2), {
    size: small ? 10 : 12,
    weight: 700,
    align: 'center',
    baseline: 'middle',
    color: tone === 'amber' ? '#2a1a08' : PALETTE.ink,
  });
}

/* ------------------------------------------------------------------ top */

function drawTopBar(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, LAYOUT.topH);
  g.addColorStop(0, 'rgba(8, 12, 32, 0.97)');
  g.addColorStop(1, 'rgba(11, 17, 42, 0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, LAYOUT.topH);
  ctx.strokeStyle = 'rgba(255, 200, 97, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.topH);
  ctx.lineTo(W, LAYOUT.topH);
  ctx.stroke();

  // Coins.
  const coinG = ctx.createRadialGradient(30, 36, 2, 34, 40, 16);
  coinG.addColorStop(0, '#fff0bf');
  coinG.addColorStop(1, '#d99a34');
  ctx.fillStyle = coinG;
  ctx.beginPath();
  ctx.arc(34, 40, 15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#a8741f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'F', 34, 45, { size: 15, weight: 800, align: 'center', color: '#8a5a12' });
  label(ctx, 'COINS', 56, 26);
  text(ctx, `${game.coins}`, 56, 51, { size: 24, weight: 800, family: MONO });

  // Night and moon phase.
  const moonX = 245;
  drawMoonDisc(ctx, moonX, 38, 15, (game.season.calendar[game.night - 1]?.phase ?? 0) / 8);
  label(ctx, 'NIGHT', 272, 26);
  text(ctx, `${game.night}`, 272, 52, { size: 24, weight: 800, family: MONO });
  text(ctx, `/ ${SEASON_NIGHTS}`, 272 + ctx.measureText(`${game.night}`).width + 8, 52, {
    size: 13, color: PALETTE.inkDim, family: MONO,
  });
  text(ctx, phaseName(game.night), 272, 65, { size: 10, color: PALETTE.inkDim, family: MONO });

  // Dew tank.
  const tankX = 404;
  label(ctx, 'DEW TANK', tankX, 26);
  ctx.fillStyle = '#0a1028';
  rr(ctx, tankX, 36, 148, 16, 8);
  ctx.fill();
  const p = tankPercent(game);
  const tg = ctx.createLinearGradient(tankX, 0, tankX + 148, 0);
  tg.addColorStop(0, '#3f8fd0');
  tg.addColorStop(1, '#8fe2ff');
  ctx.fillStyle = tg;
  rr(ctx, tankX + 2, 38, Math.max(4, 144 * p), 12, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 211, 255, 0.5)';
  rr(ctx, tankX, 36, 148, 16, 8);
  ctx.stroke();
  label(ctx, `${Math.round(game.tank.dew)} / ${game.tank.capacity} L`, tankX + 148, 26, { align: 'right', color: PALETTE.blue });
  text(ctx, '4 L per watering', tankX, 65, { size: 10, color: PALETTE.inkDim, family: MONO });

  // Weather.
  const wx = 564;
  label(ctx, 'WEATHER TONIGHT', wx, 26);
  drawWeatherIcon(ctx, weatherIconName(game.weatherNow), wx + 10, 46, 20);
  text(ctx, game.weatherNow.toUpperCase(), wx + 27, 51, { size: 14, weight: 700, family: MONO });
  const tomorrow = game.season.calendar[game.night]?.weather;
  label(ctx, tomorrow ? `TOMORROW: ${tomorrow.toUpperCase()}` : 'LAST NIGHT OF THE SEASON', wx, 65, { color: PALETTE.inkDim });

  // Season favourite.
  const fx = 776;
  label(ctx, 'SEASON FAVOURITE · PAYS 2×', fx, 26, { color: PALETTE.amber });
  drawCropIcon(ctx, game.season.favourite, fx + 12, 48, 26, game.time);
  text(ctx, game.season.favouriteName, fx + 30, 46, { size: 14, weight: 700 });
  text(ctx, `seed ${crop(game.season.favourite).seed}c · sells ${crop(game.season.favourite).price * 2}c`, fx + 30, 63, {
    size: 10, color: PALETTE.inkDim, family: MONO,
  });

  if (isMarketNight(game.night) && !game.ui.market && !game.season.over) {
    const r = { x: 1016, y: 16, w: 248, h: 40 };
    button(ctx, r, 'OPEN MARKET STALL', { tone: 'amber', small: true });
    hit(r.x, r.y, r.w, r.h, { kind: 'openMarket' });
  } else {
    ctx.fillStyle = 'rgba(255, 200, 97, 0.08)';
    rr(ctx, 1016, 16, 248, 40, 8);
    ctx.fill();
    label(ctx, isMarketNight(game.night) ? 'MARKET NIGHT' : `NEXT MARKET: NIGHT ${nextMarket(game)}`, 1028, 34, { color: PALETTE.amber });
    label(ctx, `${game.season.calendar.filter((n) => n.market && n.n >= game.night).length} market night${game.season.calendar.filter((n) => n.market && n.n >= game.night).length === 1 ? '' : 's'} left`, 1028, 48, { color: PALETTE.inkDim, size: 8 });
  }
}

function nextMarket(game) {
  const n = game.season.calendar.find((e) => e.market && e.n >= game.night);
  return n ? n.n : SEASON_NIGHTS;
}

/* ---------------------------------------------------------------- seeds */

function drawSeeds(ctx, game) {
  const x = LAYOUT.seeds.x;
  const y = LAYOUT.seeds.y;
  const w = LAYOUT.seeds.w;
  panel(ctx, x, y, w, 402);
  label(ctx, 'SEEDS', x + 12, y + 20, { color: PALETTE.amber, size: 10 });
  label(ctx, 'KEYS 1–6', x + w - 12, y + 20, { align: 'right', color: PALETTE.inkDim, size: 9 });

  CROPS.forEach((c, i) => {
    const rowY = y + 30 + i * 61;
    const selected = game.selectedCrop === c.id;
    const r = { x: x + 8, y: rowY, w: w - 16, h: 55 };
    ctx.fillStyle = selected ? 'rgba(255, 200, 97, 0.14)' : 'rgba(255, 255, 255, 0.03)';
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 1.5;
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.stroke();
    }
    // key chip
    ctx.fillStyle = selected ? PALETTE.amber : 'rgba(255,255,255,0.1)';
    rr(ctx, r.x + 6, r.y + 7, 17, 17, 4);
    ctx.fill();
    text(ctx, `${i + 1}`, r.x + 14.5, r.y + 19, {
      size: 10, weight: 800, align: 'center', color: selected ? '#2a1a08' : PALETTE.inkDim, family: MONO,
    });
    drawCropIcon(ctx, c.id, r.x + 42, r.y + 27, 30, game.time);
    text(ctx, c.name, r.x + 62, r.y + 23, { size: 11.5, weight: 700 });
    text(ctx, `${c.nights} nights · ${c.price}c`, r.x + 62, r.y + 38, {
      size: 9, color: PALETTE.inkDim, family: MONO,
    });
    const count = game.seeds[c.id];
    ctx.fillStyle = count > 0 ? 'rgba(125, 220, 138, 0.16)' : 'rgba(255, 138, 122, 0.14)';
    rr(ctx, r.x + r.w - 44, r.y + 32, 38, 16, 6);
    ctx.fill();
    text(ctx, `×${count}`, r.x + r.w - 25, r.y + 44, {
      size: 10, weight: 700, align: 'center', color: count > 0 ? PALETTE.green : PALETTE.red, family: MONO,
    });
    text(ctx, `${c.seed}c`, r.x + r.w - 8, r.y + 23, { size: 9, align: 'right', color: PALETTE.inkDim, family: MONO });
    hit(r.x, r.y, r.w, r.h, { kind: 'seed', cropId: c.id });
  });

  // Pouch, lantern stock and the night journal under the seed list.
  const py = y + 404;
  panel(ctx, x, py, w, 150);
  label(ctx, 'IN HAND', x + 12, py + 18, { color: PALETTE.amber });
  text(ctx, game.heldFirefly ? 'Firefly in the net' : TOOLS.find((t) => t.id === game.tool)?.name || '—', x + 12, py + 36, { size: 12, weight: 700 });
  text(ctx, game.heldFirefly ? 'Release it over a bed (net).' : TOOLS.find((t) => t.id === game.tool)?.hint || '', x + 12, py + 50, { size: 9, color: PALETTE.inkDim, family: MONO });
  label(ctx, `LANTERNS ${game.lanternsLeft}/4`, x + 12, py + 70, { color: PALETTE.amber, size: 8.5 });
  label(ctx, `FIREFLIES ${game.fireflies.length}`, x + w - 12, py + 70, { align: 'right', size: 8.5, color: PALETTE.inkDim });
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(x + 12, py + 78);
  ctx.lineTo(x + w - 12, py + 78);
  ctx.stroke();
  label(ctx, 'NIGHT JOURNAL', x + 12, py + 94, { color: PALETTE.amber, size: 8.5 });
  game.log.slice(-3).forEach((line, i) => {
    text(ctx, truncate(line, 27), x + 12, py + 110 + i * 12, { size: 8, color: PALETTE.inkDim, family: MONO });
  });
}

/* ------------------------------------------------------------- calendar */

function drawCalendar(ctx, game) {
  const x = W - 256;
  const y = 82;
  panel(ctx, x - 8, y, 256, 160);
  label(ctx, 'LUNAR CALENDAR', x, y + 17, { color: PALETTE.amber, size: 10 });
  label(ctx, `${SEASON_NIGHTS} NIGHTS`, x + 240, y + 17, { align: 'right', size: 9, color: PALETTE.inkDim });

  const cell = 32;
  const gap = 2;
  const cols = 7;
  const startX = x + 2;
  const startY = y + 24;
  for (const entry of game.season.calendar) {
    const i = entry.n - 1;
    const cx = startX + (i % cols) * (cell + gap);
    const cy = startY + Math.floor(i / cols) * (cell + gap);
    const current = entry.n === game.night;
    const past = entry.n < game.night;
    ctx.fillStyle = current ? PALETTE.amber : past ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.07)';
    rr(ctx, cx, cy, cell, cell, 5);
    ctx.fill();
    if (entry.market && !current) {
      ctx.strokeStyle = 'rgba(255, 200, 97, 0.55)';
      ctx.lineWidth = 1;
      rr(ctx, cx + 0.5, cy + 0.5, cell - 1, cell - 1, 5);
      ctx.stroke();
    }
    text(ctx, `${entry.n}`, cx + 4, cy + 11, {
      size: 8, weight: 700, family: MONO, color: current ? '#2a1a08' : past ? 'rgba(244,236,216,0.4)' : PALETTE.inkDim,
    });
    // phase dot
    const phase = entry.phase / 8;
    ctx.save();
    ctx.translate(cx + 16, cy + 19);
    ctx.scale(0.42, 0.42);
    drawMoonDisc(ctx, 0, 0, 12, phase);
    ctx.restore();
    // weather dot
    const wc = { Clear: '#ffe3a0', Dew: '#8fd3ff', Rain: '#5f8fd0', Cloud: '#93a0bb' }[entry.weather];
    ctx.fillStyle = wc;
    ctx.beginPath();
    ctx.arc(cx + 26, cy + 25, 2.4, 0, TAU);
    ctx.fill();
    if (entry.market) {
      ctx.fillStyle = current ? '#2a1a08' : PALETTE.amber;
      ctx.beginPath();
      ctx.arc(cx + 6, cy + 26, 1.8, 0, TAU);
      ctx.fill();
    }
  }
}

/* ---------------------------------------------------------------- goals */

function drawGoals(ctx, game) {
  const x = W - 256;
  const y = 250;
  const w = 248;
  panel(ctx, x - 8, y, 256, 214);
  label(ctx, 'GOALS', x, y + 17, { color: PALETTE.amber, size: 10 });
  label(ctx, `NIGHT ${game.night}/${SEASON_NIGHTS}`, x + 232, y + 17, { align: 'right', size: 9, color: PALETTE.inkDim });

  // Festival crate.
  text(ctx, 'FESTIVAL CRATE', x, y + 34, { size: 10, weight: 800, family: MONO, color: PALETTE.ink });
  text(ctx, game.festivalComplete ? 'FULL — ready for the festival' : 'Fill before the season ends', x + 120, y + 34, {
    size: 8.5, color: game.festivalComplete ? PALETTE.green : PALETTE.inkDim, family: MONO,
  });
  game.festival.rows.slice(0, 3).forEach((row, i) => {
    const ry = y + 44 + i * 22;
    drawCropIcon(ctx, row.cropId, x + 9, ry + 9, 18, game.time);
    text(ctx, `${crop(row.cropId).short}`, x + 23, ry + 8, { size: 9, weight: 700, family: MONO });
    const done = row.delivered >= row.need;
    text(ctx, `${row.delivered}/${row.need}`, x + 96, ry + 8, {
      size: 9, align: 'right', family: MONO, color: done ? PALETTE.green : PALETTE.inkDim,
    });
    // tiny bar
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    rr(ctx, x + 104, ry + 2, 76, 6, 3);
    ctx.fill();
    ctx.fillStyle = done ? PALETTE.green : PALETTE.amber;
    rr(ctx, x + 104, ry + 2, Math.min(1, row.delivered / row.need) * 76, 6, 3);
    ctx.fill();
  });
  const crate = { x: x + 182, y: y + 46, w: 50, h: 26 };
  button(ctx, crate, game.festivalComplete ? 'FULL' : 'FILL', { tone: 'amber', small: true });
  hit(crate.x, crate.y, crate.w, crate.h, { kind: 'crate' });

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(x, y + 112);
  ctx.lineTo(x + w, y + 112);
  ctx.stroke();

  // Season contracts.
  label(ctx, 'SEASON CONTRACTS', x, y + 128, { color: PALETTE.amber, size: 9 });
  game.contracts.forEach((c, i) => {
    const ry = y + 134 + i * 26;
    const expired = game.night > c.by && !c.done;
    const color = c.done ? PALETTE.green : expired ? PALETTE.red : PALETTE.ink;
    drawCropIcon(ctx, c.cropId, x + 8, ry + 9, 15, game.time);
    text(ctx, c.who, x + 20, ry + 10, { size: 9.5, weight: 700, color });
    text(ctx, `${c.delivered}/${c.need}`, x + 148, ry + 10, { size: 9, family: MONO, align: 'right', color });
    text(ctx, c.done ? 'PAID' : expired ? 'MISSED' : `by N${c.by}`, x + 200, ry + 10, {
      size: 8, family: MONO, align: 'right', color: c.done ? PALETTE.green : PALETTE.inkDim,
    });
    text(ctx, `+${c.reward}c`, x + 236, ry + 10, { size: 8, family: MONO, align: 'right', color: PALETTE.amber });
  });
}

/* --------------------------------------------------------------- basket */

function drawBasket(ctx, game) {
  const x = W - 256;
  const y = 470;
  const w = 248;
  panel(ctx, x - 8, y, 256, 154);
  label(ctx, 'HARVEST BASKET', x, y + 17, { color: PALETTE.amber, size: 10 });
  label(ctx, `${basketCount(game)} CROPS`, x + 232, y + 17, { align: 'right', size: 9, color: PALETTE.inkDim });

  CROPS.forEach((c, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = x + col * 78;
    const by = y + 26 + row * 29;
    const n = cropCountFor(game, c.id);
    const fav = c.id === game.season.favourite;
    ctx.fillStyle = n > 0 ? 'rgba(255, 200, 97, 0.1)' : 'rgba(255,255,255,0.03)';
    rr(ctx, bx, by, 74, 25, 5);
    ctx.fill();
    if (fav) {
      ctx.strokeStyle = 'rgba(255,200,97,0.4)';
      rr(ctx, bx, by, 74, 25, 5);
      ctx.stroke();
    }
    drawCropIcon(ctx, c.id, bx + 17, by + 12.5, 20, game.time);
    text(ctx, `×${n}`, bx + 62, by + 16, {
      size: 11, weight: 700, align: 'right', family: MONO, color: n > 0 ? PALETTE.ink : 'rgba(244,236,216,0.3)',
    });
  });

  const sell = { x, y: y + 90, w: 232, h: 32 };
  const value = basketValue(game);
  button(ctx, sell, `SELL ALL  ·  ${value} COINS`, { tone: 'amber' });
  hit(sell.x, sell.y, sell.w, sell.h, { kind: 'sell' });
  text(ctx, game.marketBonus > 0 ? 'Market Night: +25% on every sale' : 'Favourite crops pay double here', x + 4, y + 137, {
    size: 8.5, color: game.marketBonus > 0 ? PALETTE.green : PALETTE.inkDim, family: MONO,
  });
}

/* ------------------------------------------------------------- toolbar */

function drawToolbar(ctx, game) {
  const t = LAYOUT.toolbar;
  const bar = ctx.createLinearGradient(0, H - LAYOUT.botH, 0, H);
  bar.addColorStop(0, 'rgba(8, 12, 30, 0.96)');
  bar.addColorStop(1, 'rgba(6, 9, 24, 1)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, H - LAYOUT.botH, W, LAYOUT.botH);
  ctx.strokeStyle = 'rgba(255, 200, 97, 0.18)';
  ctx.beginPath();
  ctx.moveTo(0, H - LAYOUT.botH);
  ctx.lineTo(W, H - LAYOUT.botH);
  ctx.stroke();

  TOOLS.forEach((tool, i) => {
    const x = t.x + i * (t.w + t.gap);
    const active = game.tool === tool.id;
    const r = { x, y: t.y, w: t.w, h: t.h };
    ctx.fillStyle = active ? 'rgba(255, 200, 97, 0.16)' : 'rgba(255,255,255,0.04)';
    rr(ctx, x, t.y, t.w, t.h, 8);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.amber : 'rgba(255,255,255,0.09)';
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    // number badge
    ctx.fillStyle = active ? PALETTE.amber : 'rgba(255,255,255,0.12)';
    rr(ctx, x + 8, t.y + 8, 18, 16, 4);
    ctx.fill();
    text(ctx, `${i + 1}`, x + 17, t.y + 20, {
      size: 9, weight: 800, align: 'center', family: MONO, color: active ? '#2a1a08' : PALETTE.inkDim,
    });
    drawToolIcon(ctx, tool.id, x + 46, t.y + 24, game);
    text(ctx, tool.name, x + 8, t.y + 48, { size: 9.5, weight: 600, color: active ? PALETTE.amberSoft : PALETTE.ink });
    hit(r.x, r.y, r.w, r.h, { kind: 'tool', toolId: tool.id });
  });

  // Hint line between the tools and End Night.
  const hintX = t.x + 6 * (t.w + t.gap) + 8;
  text(ctx, '1–6 seeds · click a tool · Space ends night · H help', hintX, H - 44, {
    size: 9.5, color: PALETTE.inkDim, family: MONO,
  });
  text(ctx, truncate(game.lastNightReport || game.ui.banner, 46), hintX, H - 27, {
    size: 9.5, color: 'rgba(255, 220, 160, 0.8)', family: MONO,
  });

  const end = { x: 1040, y: 648, w: 224, h: 56 };
  button(ctx, end, game.season.over ? 'SEASON COMPLETE' : `END NIGHT ${game.night} →`, { tone: 'green' });
  hit(end.x, end.y, end.w, end.h, { kind: 'endNight' });
}

function truncate(str, n) {
  return str.length > n ? `${str.slice(0, n - 1)}…` : str;
}

function drawToolIcon(ctx, id, x, y, game) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = PALETTE.ink;
  ctx.fillStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  if (id === 'can') {
    ctx.fillStyle = '#b9c6d6';
    ctx.beginPath();
    ctx.roundRect(-10, -2, 16, 12, 2);
    ctx.fill();
    ctx.strokeStyle = '#b9c6d6';
    ctx.beginPath();
    ctx.arc(-6, -2, 5, Math.PI, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, 2);
    ctx.lineTo(12, -3);
    ctx.stroke();
  } else if (id === 'seed') {
    ctx.fillStyle = '#c8a86a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 9, 0.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#6b5228';
    ctx.beginPath();
    ctx.moveTo(-1, -6);
    ctx.lineTo(2, 5);
    ctx.stroke();
  } else if (id === 'trowel') {
    ctx.strokeStyle = '#c8a86a';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(2, 2);
    ctx.stroke();
    ctx.fillStyle = '#a9b6c4';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9, 7);
    ctx.lineTo(2, 10);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'lantern') {
    ctx.fillStyle = '#ffc861';
    ctx.beginPath();
    ctx.roundRect(-6, -4, 12, 12, 3);
    ctx.fill();
    ctx.strokeStyle = '#8c99a8';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(0, -13, 6, -4);
    ctx.stroke();
    ctx.fillStyle = '#5a4630';
    ctx.fillRect(-7, 8, 14, 2.5);
  } else if (id === 'net') {
    ctx.strokeStyle = '#c8a86a';
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(4, -2);
    ctx.stroke();
    ctx.strokeStyle = '#dce6ff';
    ctx.beginPath();
    ctx.ellipse(5, -5, 7, 8, 0.6, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,230,255,0.4)';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(5 + i * 2.4, -10);
      ctx.lineTo(5 + i * 2.4, 0);
      ctx.stroke();
    }
  } else if (id === 'harvest') {
    ctx.fillStyle = '#c8a86a';
    ctx.beginPath();
    ctx.arc(0, 2, 8, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#c8a86a';
    ctx.beginPath();
    ctx.arc(0, 2, 8, 0.15, Math.PI - 0.15, true);
    ctx.stroke();
    ctx.fillStyle = '#7ddc8a';
    ctx.beginPath();
    ctx.arc(-3, -2, 3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffc861';
    ctx.beginPath();
    ctx.arc(4, -3, 2.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------------------------------------------------------------- toasts */

function drawBannerAndToasts(ctx, game) {
  const g = LAYOUT.garden;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 11px ${MONO}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
  const msg = game.ui.banner;
  const tw = ctx.measureText(msg).width + 44;
  const bx = g.x + g.w / 2 - tw / 2;
  ctx.fillStyle = 'rgba(8, 12, 28, 0.8)';
  rr(ctx, bx, g.y + 4, tw, 24, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 97, 0.35)';
  ctx.stroke();
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.fillText(msg, g.x + g.w / 2, g.y + 17);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();

  let y = H - LAYOUT.botH - 36;
  const recent = game.toasts.slice(-2);
  for (let i = recent.length - 1; i >= 0; i--) {
    const toast = recent[i];
    const a = Math.min(1, (toast.life - toast.age) / 0.5);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = `600 11px ${MONO}`;
    const w = Math.min(660, ctx.measureText(toast.text).width + 34);
    const x = g.x + g.w / 2 - w / 2;
    ctx.fillStyle = toast.tone === 'warn' ? 'rgba(70, 24, 24, 0.92)' : 'rgba(10, 16, 36, 0.92)';
    rr(ctx, x, y, w, 26, 13);
    ctx.fill();
    ctx.strokeStyle = toast.tone === 'good' ? 'rgba(125,220,138,0.6)' : toast.tone === 'warn' ? 'rgba(255,138,122,0.6)' : 'rgba(255,200,97,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = toast.tone === 'good' ? '#c9f5cf' : toast.tone === 'warn' ? '#ffd0c8' : PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncate(toast.text, 96), g.x + g.w / 2, y + 13);
    ctx.restore();
    y -= 30;
  }
}

/* --------------------------------------------------------------- title */

function drawTitle(ctx, game) {
  const w = 640;
  const h = 330;
  const x = (W - w) / 2;
  const y = 196;
  // Dim only the beds, so the live HUD keeps reading around the title.
  const g = LAYOUT.garden;
  ctx.fillStyle = 'rgba(4, 8, 22, 0.62)';
  ctx.fillRect(g.x, g.y, g.w, g.h);
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 200, 97, 0.35)';
  rr(ctx, x + 8, y + 8, w - 16, h - 16, 8);
  ctx.stroke();
  ctx.restore();

  // Lanterns either side of the title.
  for (const dx of [-1, 1]) {
    const lx = W / 2 + dx * 250;
    const ly = y + 60;
    ctx.strokeStyle = '#6b5436';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, y + 18);
    ctx.lineTo(lx, ly - 14);
    ctx.stroke();
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 40);
    g.addColorStop(0, 'rgba(255, 220, 140, 0.75)');
    g.addColorStop(1, 'rgba(255, 200, 97, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, 40, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    rr(ctx, lx - 7, ly - 12, 14, 24, 4);
    ctx.fill();
  }

  text(ctx, UI_TEXT.title, W / 2, y + 88, {
    size: 54, weight: 800, align: 'center', color: PALETTE.amber, family: FONT,
  });
  text(ctx, UI_TEXT.subtitle, W / 2, y + 118, {
    size: 16, align: 'center', color: PALETTE.ink, family: FONT, weight: 500,
  });
  text(ctx, 'Plant six night crops. Water them. Harvest under the moon.', W / 2, y + 158, {
    size: 12, align: 'center', color: PALETTE.inkDim, family: MONO,
  });
  text(ctx, 'Fireflies pollinate, pests steal, and the festival crate waits.', W / 2, y + 176, {
    size: 12, align: 'center', color: PALETTE.inkDim, family: MONO,
  });

  const bw = 250;
  const bx = W / 2 - bw / 2;
  const by = y + 206;
  button(ctx, { x: bx, y: by, w: bw, h: 44 }, 'BEGIN THE SEASON', { tone: 'amber' });
  hit(bx, by, bw, 44, { kind: 'begin' });
  text(ctx, '28 nights · 6 crops · 12 beds · 4 lanterns', W / 2, y + 274, {
    size: 10.5, align: 'center', color: PALETTE.inkDim, family: MONO,
  });
  text(ctx, 'click anywhere to start', W / 2, y + 300, {
    size: 9.5, align: 'center', color: 'rgba(255, 220, 160, 0.6)', family: MONO,
  });
  hit(0, 0, W, H, { kind: 'begin' });
}

/* -------------------------------------------------------------- market */

function drawMarket(ctx, game) {
  ctx.fillStyle = 'rgba(3, 6, 18, 0.78)';
  ctx.fillRect(0, 0, W, H);
  const w = 760;
  const h = 540;
  const x = (W - w) / 2;
  const y = 100;
  panel(ctx, x, y, w, h);
  // Stall awning.
  ctx.save();
  rr(ctx, x, y, w, 12, 10);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? '#d9a34a' : '#7d3f38';
    ctx.fillRect(x + i * (w / 14), y, w / 14, 12);
  }
  ctx.restore();
  text(ctx, 'MARKET NIGHT', x + 28, y + 52, { size: 26, weight: 800, color: PALETTE.amberSoft });
  text(ctx, `Night ${game.night} of ${SEASON_NIGHTS} · the whole village is at the stall`, x + 28, y + 72, {
    size: 10, family: MONO, color: PALETTE.inkDim,
  });
  text(ctx, `${game.season.favouriteName} pays double tonight`, x + w - 28, y + 52, {
    size: 11, align: 'right', weight: 700, color: PALETTE.amber,
  });

  // Price list.
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 86);
  ctx.lineTo(x + 360, y + 86);
  ctx.stroke();
  label(ctx, 'TONIGHT’S PRICES', x + 28, y + 104, { color: PALETTE.amber, size: 9 });
  CROPS.forEach((c, i) => {
    const ry = y + 116 + i * 34;
    const fav = c.id === game.season.favourite;
    drawCropIcon(ctx, c.id, x + 44, ry + 12, 26, game.time);
    text(ctx, c.name, x + 64, ry + 10, { size: 12, weight: 700, color: fav ? PALETTE.amberSoft : PALETTE.ink });
    text(ctx, `${c.nights} nights`, x + 64, ry + 23, { size: 8, family: MONO, color: PALETTE.inkDim });
    const price = unitPrice(c.id, game.season.favourite, game.marketBonus);
    text(ctx, `${price}c`, x + 320, ry + 15, { size: 13, weight: 700, align: 'right', family: MONO, color: fav ? PALETTE.amber : PALETTE.ink });
    if (fav) {
      ctx.fillStyle = 'rgba(255,200,97,0.18)';
      rr(ctx, x + 22, ry - 2, 320, 28, 6);
      ctx.fill();
      text(ctx, '×2', x + 340, ry + 15, { size: 9, family: MONO, color: PALETTE.amber });
    }
  });

  // Orders.
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(x + 390, y + 86);
  ctx.lineTo(x + 390, y + 420);
  ctx.stroke();
  label(ctx, 'VILLAGE ORDERS', x + 410, y + 104, { color: PALETTE.amber, size: 9 });
  game.ui.marketOrders.forEach((o, i) => {
    const ry = y + 120 + i * 74;
    ctx.fillStyle = o.filled ? 'rgba(125,220,138,0.08)' : 'rgba(255,255,255,0.04)';
    rr(ctx, x + 406, ry, 324, 64, 8);
    ctx.fill();
    ctx.strokeStyle = o.filled ? 'rgba(125,220,138,0.35)' : 'rgba(255,255,255,0.09)';
    ctx.stroke();
    text(ctx, o.who, x + 420, ry + 20, { size: 11.5, weight: 700 });
    drawCropIcon(ctx, o.cropId, x + 432, ry + 42, 20, game.time);
    text(ctx, `${o.need}× ${crop(o.cropId).name}`, x + 448, ry + 46, { size: 10, family: MONO, color: PALETTE.inkDim });
    text(ctx, `${o.reward}c`, x + 638, ry + 42, { size: 12, weight: 700, align: 'right', family: MONO, color: PALETTE.amber });
    const br = { x: x + 650, y: ry + 12, w: 66, h: 24 };
    button(ctx, br, o.filled ? 'PAID' : 'FULFIL', { tone: o.filled ? 'green' : 'amber', small: true });
    if (!o.filled) hit(br.x, br.y, br.w, br.h, { kind: 'marketOrder', orderId: o.id });
  });

  // Footer.
  // Tonight's takings recap fills the stall's lower half.
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  rr(ctx, x + 28, y + 322, 336, 118, 8);
  ctx.fill();
  label(ctx, 'BASKET VALUE TONIGHT', x + 44, y + 346, { size: 8.5, color: PALETTE.inkDim });
  text(ctx, `${basketValue(game)}c`, x + 44, y + 378, { size: 26, weight: 800, family: MONO, color: PALETTE.amberSoft });
  text(ctx, `${basketCount(game)} crops · ${game.marketBonus > 0 ? '+25% market bonus' : 'market prices'} · ${game.season.favouriteName} 2×`, x + 44, y + 398, {
    size: 8.5, family: MONO, color: PALETTE.inkDim,
  });
  text(ctx, 'Orders pay on top of the crop price.', x + 44, y + 416, { size: 8.5, family: MONO, color: PALETTE.inkDim });
  label(ctx, `${basketCount(game)} CROPS IN THE BASKET · FAVOURITES PAY DOUBLE · MARKET NIGHT +25%`, x + 28, y + h - 92, {
    size: 8.5, color: PALETTE.inkDim,
  });
  const sell = { x: x + 28, y: y + h - 74, w: 300, h: 42 };
  button(ctx, sell, `SELL ALL  ·  ${basketValue(game)} COINS`, { tone: 'amber' });
  hit(sell.x, sell.y, sell.w, sell.h, { kind: 'sell' });
  const close = { x: x + w - 190, y: y + h - 74, w: 162, h: 42 };
  button(ctx, close, 'BACK TO THE GARDEN');
  hit(close.x, close.y, close.w, close.h, { kind: 'closeMarket' });
}

/* ------------------------------------------------------------ festival */

function drawFestival(ctx, game) {
  ctx.fillStyle = 'rgba(3, 6, 18, 0.8)';
  ctx.fillRect(0, 0, W, H);
  const w = 780;
  const h = 540;
  const x = (W - w) / 2;
  const y = 96;
  panel(ctx, x, y, w, h);
  const r = game.results || {
    stars: 1, coins: game.coins, earned: game.coinsEarned, harvested: game.harvested,
    contractsDone: 0, contracts: 3, crate: 0, favourite: game.season.favouriteName, festivalComplete: false,
  };

  // Lantern garland.
  ctx.strokeStyle = 'rgba(255, 200, 97, 0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 26);
  ctx.quadraticCurveTo(W / 2, y + 54, x + w - 30, y + 26);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const lx = x + 30 + t * (w - 60);
    const ly = y + 26 + Math.sin(t * Math.PI) * 26;
    const g = ctx.createRadialGradient(lx, ly + 8, 1, lx, ly + 8, 16);
    g.addColorStop(0, 'rgba(255, 220, 140, 0.7)');
    g.addColorStop(1, 'rgba(255, 200, 97, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly + 8, 16, 0, TAU);
    ctx.fill();
    ctx.fillStyle = i % 2 ? '#ffd98a' : '#8fd3ff';
    rr(ctx, lx - 4, ly + 3, 8, 11, 2);
    ctx.fill();
  }

  text(ctx, 'THE HARVEST FESTIVAL', W / 2, y + 100, { size: 32, weight: 800, align: 'center', color: PALETTE.amber });
  text(ctx, r.festivalComplete ? 'The crate arrived full. The whole village came.' : 'The crate was lighter than the village hoped.', W / 2, y + 126, {
    size: 12, align: 'center', family: MONO, color: PALETTE.inkDim,
  });

  // Stars.
  for (let i = 0; i < 5; i++) {
    const sx = W / 2 - 88 + i * 44;
    const filled = i < Math.min(5, r.stars);
    ctx.save();
    ctx.translate(sx, y + 166);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rad = k % 2 ? 7 : 16;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? PALETTE.amber : 'rgba(255,255,255,0.12)';
    ctx.fill();
    if (filled) {
      ctx.shadowColor = PALETTE.amber;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
  text(ctx, `${r.stars} of 5 festival stars`, W / 2, y + 204, { size: 10, align: 'center', family: MONO, color: PALETTE.inkDim });

  // Totals grid.
  const stats = [
    ['COINS BANKED', `${r.coins}`],
    ['EARNED ALL SEASON', `${r.earned}c`],
    ['CROPS HARVESTED', `${r.harvested}`],
    ['CONTRACTS KEPT', `${r.contractsDone}/${r.contracts}`],
    ['FESTIVAL CRATE', `${r.crate}%`],
    ['FAVOURITE', r.favourite],
  ];
  stats.forEach(([k, v], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = x + 60 + col * 226;
    const by = y + 232 + row * 74;
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    rr(ctx, bx, by, 206, 60, 8);
    ctx.fill();
    label(ctx, k, bx + 14, by + 20, { size: 8, color: PALETTE.inkDim });
    text(ctx, v, bx + 14, by + 45, { size: 19, weight: 800, family: MONO, color: PALETTE.amberSoft });
  });

  // Best beds line.
  text(ctx, `Season favourite: ${r.favourite} paid double all season. Seeds banked for another year.`, x + 60, y + 414, {
    size: 10, family: MONO, color: PALETTE.inkDim,
  });

  const again = { x: W / 2 - 120, y: y + 448, w: 240, h: 44 };
  button(ctx, again, 'PLANT A NEW SEASON', { tone: 'amber' });
  hit(again.x, again.y, again.w, again.h, { kind: 'restart' });
  text(ctx, 'the beds will be waiting at nightfall', W / 2, y + 512, {
    size: 9, align: 'center', family: MONO, color: 'rgba(255,220,160,0.55)',
  });
}

/* ----------------------------------------------------------------- help */

function drawHelp(ctx, game) {
  const w = 560;
  const h = 380;
  const x = (W - w) / 2;
  const y = 150;
  ctx.fillStyle = 'rgba(3, 6, 18, 0.8)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, x, y, w, h);
  text(ctx, 'HOW THE NIGHT GARDEN WORKS', x + 28, y + 40, { size: 18, weight: 800, color: PALETTE.amber });
  const lines = [
    ['1', 'Choose a seed with keys 1–6, then click an empty bed to plant it.'],
    ['2', 'Water with the can (tool 1). Water is dew in the tank, and it carries to tomorrow.'],
    ['3', 'END NIGHT grows every watered bed. Soaked soil grows fastest, dry soil barely grows.'],
    ['4', 'Ripe beds show RIPE. Harvest with tool 6, then SELL ALL — favourites pay double.'],
    ['5', 'Fireflies pollinate a bed and its neighbours. Net one (tool 5), release it on a bed.'],
    ['6', 'Slugs eat growth, moths steal ripe crops. Click a pest to shoo it before its ring runs out.'],
    ['7', 'Fill the FESTIVAL CRATE before night 28. Keep the three contracts for extra coins.'],
    ['8', 'Market Night (7, 14, 21, 28) brings village orders and +25% prices.'],
  ];
  lines.forEach(([n, line], i) => {
    const ly = y + 74 + i * 33;
    ctx.fillStyle = 'rgba(255,200,97,0.18)';
    rr(ctx, x + 28, ly - 14, 20, 20, 6);
    ctx.fill();
    text(ctx, n, x + 38, ly + 1, { size: 10, align: 'center', weight: 800, family: MONO, color: PALETTE.amber });
    text(ctx, line, x + 58, ly, { size: 10.5, color: PALETTE.ink, family: MONO });
  });
  const close = { x: W / 2 - 90, y: y + h - 58, w: 180, h: 38 };
  button(ctx, close, 'BACK TO THE GARDEN', { tone: 'green' });
  hit(close.x, close.y, close.w, close.h, { kind: 'closeHelp' });
  hit(0, 0, W, H, { kind: 'closeHelp' });
}

/* ------------------------------------------------------------- assembly */

export function drawHud(ctx, game, view) {
  HITS.length = 0;
  drawTopBar(ctx, game);
  drawSeeds(ctx, game);
  drawCalendar(ctx, game);
  drawGoals(ctx, game);
  drawBasket(ctx, game);
  drawToolbar(ctx, game);
  drawBannerAndToasts(ctx, game);

  if (game.ui.title) drawTitle(ctx, game);
  else if (game.ui.help) drawHelp(ctx, game);
  else if (game.ui.festival) drawFestival(ctx, game);
  else if (game.ui.market) drawMarket(ctx, game);
}
