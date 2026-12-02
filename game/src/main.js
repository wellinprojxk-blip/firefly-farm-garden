// main.js — boots the canvas, builds a season, and runs the frame loop.
// Wiring only: game rules are garden.js, the world is render.js, the panels are hud.js.

import { W, H } from './config.js';
import { createGame, tick, endNight, toast } from './garden.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);

const seed = Number(params.get('seed') || 15);
const view = { mouse: null, hoverBed: null, press: null };
let game = createGame(Number.isFinite(seed) ? seed : 15);

// ?shot=... stages a real state for the four screenshots.
const shot = params.get('shot');
if (shot) applyShot(game, shot, view);

function startSeason() {
  game = createGame(Number.isFinite(seed) ? seed : 15);
  game.ui.title = false;
  toast(game, 'A new season. Pick a seed with 1–6 and click a bed.', 'good');
  view.hoverBed = null;
  announce('A new season begins. Click a bed to plant.');
}

const status = document.getElementById('status');
function announce(text) {
  if (status) status.textContent = text;
}

attachInput(canvas, game, view, startSeason);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(game, dt);
  drawScene(ctx, game, view);
  drawHud(ctx, game, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for the maker's own play-testing and screenshot runs.
window.__firefly = {
  get game() { return game; },
  view,
  endNight: () => endNight(game),
  tick: (dt) => tick(game, dt),
  restart: startSeason,
  startAudio: initAudio,
};
announce('Firefly Farm. Choose a seed with keys 1 to 6, then click a bed.');
