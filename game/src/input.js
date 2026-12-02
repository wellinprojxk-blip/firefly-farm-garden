// input.js — mouse and keyboard, translated into the garden's moves.
// It knows where beds and panels are, never how they are drawn.

import { BED_RECTS } from './config.js';
import { hitTest } from './hud.js';
import { CROPS, crop, isRipe, stageLabel, soilLabel } from './crops.js';
import {
  selectCrop, selectTool, plant, water, harvest, sellAll, fillCrate, endNight,
  catchFirefly, releaseFirefly, useLantern, clearBed, shooPest, fulfilOrder, toast,
} from './garden.js';
import { play, initAudio, toggleMute } from './audio.js';

const TOOL_KEYS = {
  q: 'can', w: 'seed', e: 'trowel', r: 'lantern', t: 'net', y: 'harvest',
};

function bedAt(x, y) {
  for (let i = 0; i < BED_RECTS.length; i++) {
    const r = BED_RECTS[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return null;
}

export function attachInput(canvas, game, view, onRestart) {
  const toGame = (event) => {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * canvas.width,
      y: ((event.clientY - box.top) / box.height) * canvas.height,
    };
  };

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    view.mouse = p;
    view.hoverBed = bedAt(p.x, p.y);
    canvas.style.cursor = view.hoverBed !== null
      ? (game.beds[view.hoverBed].crop ? 'pointer' : 'crosshair')
      : 'default';
  });

  canvas.addEventListener('pointerleave', () => {
    view.hoverBed = null;
    view.mouse = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    initAudio();
    const p = toGame(event);
    view.mouse = p;
    const action = hitTest(p.x, p.y);
    const bed = bedAt(p.x, p.y);
    view.press = { x: p.x, y: p.y, t: performance.now() };

    if (action) {
      handleAction(action, game, p, onRestart);
      return;
    }
    if (game.ui.title || game.ui.market || game.ui.festival || game.ui.help) return;
    if (bed !== null) handleBed(game, bed);
    else if (game.tool === 'net' && !game.heldFirefly) {
      if (catchFirefly(game, p.x, p.y)) play('firefly');
    }
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (game.ui.market || game.ui.festival) return;
    selectTool(game, 'can');
  });

  window.addEventListener('keydown', (event) => {
    initAudio();
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      if (game.ui.title) {
        game.ui.title = false;
        toast(game, 'The gate closes behind you. The beds are yours.', 'good');
      } else if (game.ui.festival) {
        onRestart();
      } else if (!game.ui.market && !game.ui.help) {
        doEndNight(game);
      }
      return;
    }
    if (key === 'escape') {
      game.ui.market = false;
      game.ui.help = false;
      return;
    }
    if (key === 'h') {
      game.ui.help = !game.ui.help;
      return;
    }
    if (key === 'm' && game.ui.market === false) {
      if (game.season.calendar[game.night - 1]?.market && !game.season.over) game.ui.market = true;
      else toast(game, 'The stall opens on Market Night.', 'calm');
      return;
    }
    if (key === 'k') {
      const muted = toggleMute();
      toast(game, muted ? 'Sound off.' : 'Sound on.', 'calm');
      return;
    }
    if (game.ui.title || game.ui.market || game.ui.festival || game.ui.help) return;

    if (/^[1-6]$/.test(key)) {
      const crop = CROPS[Number(key) - 1];
      selectCrop(game, crop.id);
      play('plant');
      return;
    }
    if (TOOL_KEYS[key]) {
      selectTool(game, TOOL_KEYS[key]);
      return;
    }
  });
}

function doEndNight(game) {
  if (game.season.over) return;
  const res = endNight(game);
  if (res && !res.over) play('night');
}

function handleAction(action, game, p, onRestart) {
  switch (action.kind) {
    case 'begin':
      game.ui.title = false;
      play('coin');
      toast(game, 'The gate closes behind you. The beds are yours.', 'good');
      break;
    case 'seed':
      selectCrop(game, action.cropId);
      play('plant');
      break;
    case 'tool':
      selectTool(game, action.toolId);
      break;
    case 'sell': {
      const v = sellAll(game);
      if (v > 0) play('coin');
      break;
    }
    case 'crate':
      if (fillCrate(game)) play('coin');
      break;
    case 'endNight':
      doEndNight(game);
      break;
    case 'openMarket':
      game.ui.market = true;
      break;
    case 'closeMarket':
      game.ui.market = false;
      break;
    case 'marketOrder':
      if (fulfilOrder(game, action.orderId)) play('coin');
      break;
    case 'restart':
      onRestart();
      break;
    case 'closeHelp':
      game.ui.help = false;
      break;
    default:
      break;
  }
}

/** What a click on a bed does depends on the RIPE state, a pest, or the held tool. */
function handleBed(game, index) {
  const bed = game.beds[index];
  const pest = game.pests.find((p) => p.bed === index);
  if (pest) {
    shooPest(game, index);
    play('shoo');
    return;
  }
  if (game.heldFirefly && game.tool === 'net') {
    releaseFirefly(game, index);
    play('firefly');
    return;
  }
  if (game.tool === 'can') {
    if (water(game, index)) play('water');
    return;
  }
  if (game.tool === 'trowel') {
    clearBed(game, index);
    return;
  }
  if (game.tool === 'lantern') {
    useLantern(game, index);
    play('firefly');
    return;
  }
  if (game.tool === 'net') {
    const caught = catchFirefly(game, bed.x, bed.y);
    if (!caught) toast(game, 'No fireflies close enough — click one directly.', 'calm');
    return;
  }
  if (game.tool === 'harvest') {
    if (harvest(game, index)) play('harvest');
    return;
  }
  if (bed.crop && isRipe(bed)) {
    if (harvest(game, index)) play('harvest');
    return;
  }
  if (!bed.crop) {
    if (plant(game, index)) play('plant');
    return;
  }
  toast(game, `${crop(bed.crop).name}: ${stageLabel(bed)} nights grown · ${soilLabel(bed.moisture)} soil.`, 'calm');
}
