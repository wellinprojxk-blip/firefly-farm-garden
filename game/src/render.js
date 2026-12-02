// render.js — paints the night garden itself: sky, moon, beds, crops, fireflies, pests and the gardener.
// One job: the world. The HUD panels are hud.js, and neither file knows how input works.

import { W, H, PALETTE, LAYOUT, BED_RECTS, BEDS } from './config.js';
import { crop, isRipe, stageFraction, stageLabel, soilLabel } from './crops.js';

const TAU = Math.PI * 2;

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function glow(ctx, x, y, r, color, strength = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, strength));
  g.addColorStop(0.55, rgba(color, strength * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

const STAR_SEED = Array.from({ length: 130 }, (_, i) => {
  let a = (i * 2654435761) % 4294967296;
  a = (a ^ (a >>> 13)) >>> 0;
  return {
    x: (a % 1280) + ((a >>> 7) % 100) / 100,
    y: ((a >>> 11) % 520) + ((a >>> 3) % 100) / 100,
    r: 0.6 + ((a >>> 17) % 15) / 10,
    tw: ((a >>> 21) % 100) / 100,
  };
});

export function drawMoonDisc(ctx, x, y, r, phase) {
  ctx.save();
  glow(ctx, x, y, r * 3.4, '#9fb4ff', 0.28);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#fbfdff');
  g.addColorStop(0.7, '#dfe6ff');
  g.addColorStop(1, '#b9c4ee');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  // Shadow disc slides across according to the lunar phase.
  const shift = Math.cos(phase * TAU) * r * 2.05;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(x + shift, y - r * 0.06, r * 0.98, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx, game, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.5, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  for (const s of STAR_SEED) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + s.tw * 9));
    ctx.fillStyle = rgba('#dbe6ff', 0.25 + tw * 0.55);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * (0.7 + tw * 0.5), 0, TAU);
    ctx.fill();
  }

  // A far hill line behind the garden wall, and the moon over it.
  ctx.fillStyle = '#0b1a2e';
  ctx.beginPath();
  ctx.moveTo(LAYOUT.garden.x, LAYOUT.garden.y + 46);
  for (let x = LAYOUT.garden.x; x <= LAYOUT.garden.x + LAYOUT.garden.w; x += 40) {
    const y = LAYOUT.garden.y + 40 + Math.sin(x * 0.013 + game.seed) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(LAYOUT.garden.x + LAYOUT.garden.w, LAYOUT.garden.y);
  ctx.lineTo(LAYOUT.garden.x, LAYOUT.garden.y);
  ctx.closePath();
  ctx.fill();
  drawMoonDisc(ctx, 880, LAYOUT.garden.y + 40, 19, game.season.calendar[game.night - 1]?.phase / 8 || 0.4);
}

function drawGardenGround(ctx, game, t) {
  const g = LAYOUT.garden;
  const grad = ctx.createLinearGradient(g.x, g.y, g.x, g.y + g.h);
  grad.addColorStop(0, PALETTE.grassDark);
  grad.addColorStop(0.4, PALETTE.grass);
  grad.addColorStop(1, '#0b2119');
  ctx.fillStyle = grad;
  ctx.fillRect(g.x, g.y, g.w, g.h);

  // Grass blades, scattered but stable.
  ctx.strokeStyle = rgba('#4f9a63', 0.26);
  ctx.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x = g.x + ((i * 97) % g.w);
    const y = g.y + 30 + ((i * 151) % (g.h - 30));
    const h = 3 + ((i * 7) % 5);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(t * 1.2 + i) * 2, y - h * 0.6, x + 2, y - h);
    ctx.stroke();
  }

  // Hedge along the top of the garden.
  ctx.fillStyle = '#0c2a1e';
  ctx.beginPath();
  ctx.moveTo(g.x, g.y + 34);
  for (let x = g.x; x <= g.x + g.w; x += 26) {
    ctx.quadraticCurveTo(x + 13, g.y + 14, x + 26, g.y + 34);
  }
  ctx.lineTo(g.x + g.w, g.y - 4);
  ctx.lineTo(g.x, g.y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#2f7a4f', 0.35);
  for (let x = g.x + 8; x < g.x + g.w; x += 26) {
    ctx.beginPath();
    ctx.arc(x, g.y + 22, 6, 0, TAU);
    ctx.fill();
  }

  // Low fence down both sides of the plot.
  for (const side of [g.x + 9, g.x + g.w - 9]) {
    ctx.strokeStyle = '#5a4630';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side, g.y + 40);
    ctx.lineTo(side, g.y + g.h - 10);
    ctx.stroke();
    ctx.strokeStyle = rgba('#7a603e', 0.7);
    ctx.lineWidth = 2;
    for (let y = g.y + 60; y < g.y + g.h - 12; y += 46) {
      ctx.beginPath();
      ctx.moveTo(side - 6, y);
      ctx.lineTo(side + 6, y);
      ctx.stroke();
    }
  }
}

/* ---------------------------------------------------------------- crops */

function stem(ctx, x, baseY, height, color, width = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x - 3, baseY - height * 0.6, x + 2, baseY - height);
  ctx.stroke();
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len * 0.5, 0, len * 0.55, len * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function berry(ctx, x, y, r, color, accent) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba(accent, 0.85);
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, TAU);
  ctx.fill();
}

function drawCropArt(ctx, id, growth, ripe, cx, baseY, t, hue) {
  const sway = Math.sin(t * 1.4 + cx * 0.05) * 2;
  const h = 22 + 78 * growth;
  const c = crop(id);

  // A soft mound of soil the plant rises from.
  ctx.fillStyle = 'rgba(18, 10, 6, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 16 + growth * 8, 4, 0, 0, TAU);
  ctx.fill();

  if (id === 'pea') {
    stem(ctx, cx + sway, baseY, h, c.leafDeep, 3);
    for (let i = 0; i < 4; i++) {
      const y = baseY - h * (0.24 + i * 0.19);
      leaf(ctx, cx + sway, y, 14 + growth * 10, i % 2 ? -0.7 : 0.7, i % 2 ? c.leaf : c.leafDeep);
    }
    if (growth > 0.4) {
      for (let i = 0; i < (ripe ? 3 : 2); i++) {
        const px = cx + sway + (i - 1) * 13;
        const py = baseY - h * (0.45 + i * 0.17);
        ctx.fillStyle = ripe ? c.fruit : '#7fae5f';
        ctx.beginPath();
        ctx.ellipse(px, py, 6 + growth * 3, 4 + growth * 2, 0.4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = rgba(c.leafDeep, 0.8);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  } else if (id === 'carrot') {
    for (let i = 0; i < 6; i++) {
      const a = -1.35 + i * 0.54;
      const len = 20 + h * 0.78;
      ctx.save();
      ctx.translate(cx, baseY - 2);
      ctx.rotate(a * 0.34 + sway * 0.01);
      ctx.strokeStyle = i % 2 ? c.leaf : c.leafDeep;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.2, -len * 0.7, len * 0.1, -len);
      ctx.stroke();
      leaf(ctx, len * 0.16, -len * 0.9, 9, 0.8, i % 2 ? c.leaf : c.leafDeep);
      ctx.restore();
    }
    if (growth > 0.5) {
      const rr = 5 + growth * 8;
      const g = ctx.createLinearGradient(cx, baseY - rr, cx, baseY + rr);
      g.addColorStop(0, c.fruit);
      g.addColorStop(1, '#c96a25');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - rr, baseY - 4);
      ctx.quadraticCurveTo(cx, baseY + rr * 1.9, cx + rr, baseY - 4);
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'dewberry' || id === 'glowberry') {
    const r = 15 + 17 * growth;
    if (id === 'glowberry' && growth > 0.5) {
      glow(ctx, cx, baseY - h * 0.6, r * 2.2, c.fruit, 0.22 + 0.12 * Math.sin(t * 2));
    }
    ctx.fillStyle = c.leafDeep;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - h * 0.42, r, r * 0.95, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c.leaf;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.25, baseY - h * 0.5, r * 0.7, r * 0.66, 0.3, 0, TAU);
    ctx.fill();
    leaf(ctx, cx + r * 0.4, baseY - h * 0.2, 12, 0.5, c.leafDeep);
    const berries = growth > 0.3 ? Math.round(2 + growth * 6) : 0;
    for (let i = 0; i < berries; i++) {
      const a = i * 2.1 + cx;
      const bx = cx + Math.cos(a) * r * 0.72;
      const by = baseY - h * 0.45 + Math.sin(a) * r * 0.6;
      berry(ctx, bx, by, 3 + growth * 2.8, ripe ? c.fruit : rgba(c.fruit, 0.6), c.accent);
    }
  } else if (id === 'pumpkin') {
    stem(ctx, cx + sway, baseY, h * 0.5, c.leafDeep, 3);
    leaf(ctx, cx - 8, baseY - h * 0.3, 15, -0.4, c.leaf);
    leaf(ctx, cx + 9, baseY - h * 0.4, 13, 0.9, c.leafDeep);
    const r = 8 + 25 * growth;
    if (growth > 0.35) {
      const g = ctx.createRadialGradient(cx - r * 0.3, baseY - r * 0.9, r * 0.2, cx, baseY - r * 0.6, r * 1.3);
      g.addColorStop(0, ripe ? '#ffc46e' : '#e08a3a');
      g.addColorStop(1, ripe ? c.fruit : '#a75f25');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - r * 0.55, r, r * 0.82, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba('#8c4a16', 0.6);
      ctx.lineWidth = 1.4;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(cx, baseY - r * 0.55, Math.abs(i) * r * 0.3 + 1, r * 0.8, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#4b7a36';
      ctx.fillRect(cx - 3, baseY - r * 1.45, 6, r * 0.35);
    }
    if (ripe) {
      ctx.fillStyle = c.accent;
      const s = 3.5 + Math.sin(t * 3) * 0.8;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const rr = i % 2 ? s : s * 0.45;
        ctx.lineTo(cx + r * 0.2 + Math.cos(a) * rr, baseY - r * 1.25 + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (id === 'melon') {
    stem(ctx, cx, baseY, h * 0.7, '#4f8a5b', 2.4);
    leaf(ctx, cx - 10, baseY - h * 0.5, 13, -0.6, c.leaf);
    leaf(ctx, cx + 10, baseY - h * 0.4, 11, 0.8, c.leafDeep);
    const r = 7 + 22 * growth;
    if (growth > 0.3) {
      const g = ctx.createRadialGradient(cx - r * 0.4, baseY - r * 0.9, r * 0.15, cx, baseY - r * 0.6, r * 1.2);
      g.addColorStop(0, '#f4ffe8');
      g.addColorStop(1, ripe ? c.fruit : '#9fb894');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - r * 0.62, r * 0.82, r, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba('#7d9a72', 0.55);
      ctx.lineWidth = 1.3;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(cx + i * r * 0.34, baseY - r * 0.62, r * 0.16, r * 0.92, 0, 0, TAU);
        ctx.stroke();
      }
      if (ripe) glow(ctx, cx, baseY - r * 0.6, r * 1.7, c.accent, 0.16);
    }
  }
  if (hue) {
    ctx.fillStyle = hue;
  }
}

/** Small crop icon for the seed list, the basket and the market stall. */
export function drawCropIcon(ctx, id, x, y, size, t = 0) {
  const c = crop(id);
  if (!c) return;
  ctx.save();
  ctx.translate(x, y);
  const s = size / 40;
  ctx.scale(s, s);
  if (id === 'glowberry') glow(ctx, 0, -8, 22, c.fruit, 0.25);
  if (id === 'carrot') {
    ctx.fillStyle = c.leafDeep;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 3, -12, 2.4, 8, i * 0.22, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = c.fruit;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(0, 16, 6, -4);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'pea') {
    ctx.fillStyle = c.leafDeep;
    ctx.beginPath();
    ctx.ellipse(0, -2, 12, 7, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = c.fruit;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 6, -2 + i * 3, 3.4, 0, TAU);
      ctx.fill();
    }
  } else if (id === 'dewberry' || id === 'glowberry') {
    ctx.fillStyle = c.leafDeep;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 12, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7;
      ctx.fillStyle = i % 2 ? c.fruit : c.leaf;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6 - 2, 3.6, 0, TAU);
      ctx.fill();
    }
  } else if (id === 'pumpkin') {
    ctx.fillStyle = c.fruit;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 11, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#8c4a16', 0.6);
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 4, 2, Math.abs(i) * 3 + 1, 10, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.fillStyle = '#4b7a36';
    ctx.fillRect(-2, -14, 4, 7);
  } else if (id === 'melon') {
    ctx.fillStyle = c.fruit;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 14, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#7d9a72', 0.7);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 4, 0, 1.6, 12, 0, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ---------------------------------------------------------------- beds */

function drawBed(ctx, game, index, bed, rect, hover, t) {
  const { x, y, w, h } = rect;
  const ripe = bed.crop && isRipe(bed);
  const empty = !bed.crop;

  ctx.save();
  // Ground shadow under the raised bed.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h - 8, w * 0.47, 13, 0, 0, TAU);
  ctx.fill();

  // Wooden frame.
  const frame = ctx.createLinearGradient(x, y, x, y + h);
  frame.addColorStop(0, '#6b5136');
  frame.addColorStop(1, '#3b2b1c');
  ctx.fillStyle = frame;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = hover ? PALETTE.amber : 'rgba(120, 90, 58, 0.9)';
  ctx.lineWidth = hover ? 2.5 : 1.5;
  ctx.stroke();

  // Soil.
  const sx = x + 7;
  const sy = y + 8;
  const sw = w - 14;
  const sh = h - 16;
  const wet = bed.moisture / 100;
  const soil = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  soil.addColorStop(0, wet > 0.6 ? '#3a2a1f' : '#503a27');
  soil.addColorStop(1, wet > 0.6 ? '#241812' : '#33241a');
  ctx.fillStyle = soil;
  roundRect(ctx, sx, sy, sw, sh, 8);
  ctx.fill();
  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, 8);
  ctx.clip();

  // Furrows.
  ctx.strokeStyle = rgba('#1d1109', 0.45);
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const fy = sy + 28 + i * 24;
    ctx.beginPath();
    ctx.moveTo(sx + 6, fy);
    ctx.quadraticCurveTo(sx + sw / 2, fy + 4, sx + sw - 6, fy);
    ctx.stroke();
  }
  // Wet sheen.
  if (bed.moisture >= 70) {
    ctx.fillStyle = 'rgba(90, 150, 210, 0.13)';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const dx = sx + 14 + ((i * 37) % (sw - 28));
      const dy = sy + 22 + ((i * 53) % (sh - 40));
      ctx.beginPath();
      ctx.ellipse(dx, dy, 7, 2.4, 0, 0, TAU);
      ctx.stroke();
    }
  } else if (bed.moisture < 35) {
    ctx.fillStyle = 'rgba(120, 90, 40, 0.16)';
    ctx.fillRect(sx, sy, sw, sh);
  }

  if (bed.crop) {
    const baseY = sy + sh - 24;
    const growth = stageFraction(bed);
    drawCropArt(ctx, bed.crop, growth, ripe, x + w / 2, baseY, t, null);
    if (ripe) {
      glow(ctx, x + w / 2, baseY - 30, 46, PALETTE.amber, 0.16);
    }
  } else {
    // Empty bed: seed holes and a few sprouts of the last crop.
    ctx.fillStyle = 'rgba(20, 12, 8, 0.5)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(sx + 34 + i * 45, sy + sh - 40, 7, 3, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // Lantern on the bed's corner post.
  if (bed.lantern) {
    const lx = x + w - 16;
    const ly = y + 22;
    ctx.strokeStyle = '#6b5436';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, y - 2);
    ctx.lineTo(lx, y + 18);
    ctx.stroke();
    glow(ctx, lx, ly + 6, 48, PALETTE.amber, 0.22 + 0.04 * Math.sin(t * 3 + index));
    ctx.fillStyle = '#2a1d12';
    roundRect(ctx, lx - 6, ly + 2, 12, 16, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.amberSoft;
    roundRect(ctx, lx - 4, ly + 4, 8, 12, 2);
    ctx.fill();
  }

  // Nameplate / growth line.
  ctx.fillStyle = 'rgba(8, 12, 26, 0.72)';
  roundRect(ctx, x + 10, y + h - 24, w - 20, 17, 8);
  ctx.fill();
  ctx.font = '600 10px ui-monospace, "SF Mono", Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (empty) {
    ctx.fillStyle = 'rgba(244, 236, 216, 0.45)';
    ctx.fillText('EMPTY BED', x + 20, y + h - 15);
  } else {
    ctx.fillStyle = ripe ? PALETTE.amberSoft : PALETTE.ink;
    ctx.fillText(crop(bed.crop).short, x + 20, y + h - 15);
    ctx.textAlign = 'right';
    ctx.fillStyle = soilLabel(bed.moisture) === 'SOAKED' ? PALETTE.blue : PALETTE.inkDim;
    ctx.fillText(stageLabel(bed), x + w - 20, y + h - 15);
  }

  // RIPE badge.
  if (ripe) {
    const bw = 44;
    const bx = x + w - bw - 12;
    const by = y + 12;
    ctx.fillStyle = PALETTE.amber;
    roundRect(ctx, bx, by, bw, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#2a1a08';
    ctx.font = '800 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RIPE', bx + bw / 2, by + 9.5);
  }

  // Moisture pill on empty or planted beds.
  if (!empty && !ripe) {
    const label = soilLabel(bed.moisture);
    if (label !== 'DAMP') {
      ctx.fillStyle = label === 'SOAKED' ? 'rgba(70, 130, 190, 0.85)' : 'rgba(120, 80, 40, 0.85)';
      roundRect(ctx, x + 12, y + 12, 52, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#f0f6ff';
      ctx.font = '700 9px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + 38, y + 20);
    }
  }

  if (hover) {
    ctx.strokeStyle = rgba('#ffc861', 0.85);
    ctx.lineWidth = 2;
    roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 12);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------ pests/rain */

function drawPests(ctx, game, t) {
  for (const pest of game.pests) {
    const rect = BED_RECTS[pest.bed];
    if (!rect) continue;
    const x = rect.x + rect.w * 0.62;
    const y = rect.y + rect.h * 0.42;
    ctx.save();
    const blink = pest.timer < 8 && Math.sin(t * 10) > 0;
    if (pest.type === 'slug') {
      ctx.fillStyle = blink ? '#ff9a7a' : '#a8c46a';
      ctx.beginPath();
      ctx.ellipse(x, y, 15, 7, -0.1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#dff0b0';
      ctx.beginPath();
      ctx.ellipse(x + 10, y - 2, 5, 4, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#dff0b0';
      ctx.lineWidth = 1.4;
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + 12, y - 4);
        ctx.quadraticCurveTo(x + 16, y - 12, x + 14 + d * 4, y - 14);
        ctx.stroke();
      }
      ctx.fillStyle = '#2a3312';
      ctx.beginPath();
      ctx.arc(x + 13, y - 3, 1.2, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = blink ? '#ffb3c8' : '#e2d6ff';
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + d * 8, y - 2, 9, 6, d * 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#8a7fb8';
      ctx.beginPath();
      ctx.ellipse(x, y, 3, 7, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#cfc4ff';
      ctx.lineWidth = 1;
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.quadraticCurveTo(x + d * 6, y - 14, x + d * 11, y - 12);
        ctx.stroke();
      }
    }
    // Timer ring: shoo it before it strikes.
    const frac = Math.max(0, pest.timer / 24);
    ctx.strokeStyle = frac > 0.4 ? 'rgba(255, 214, 130, 0.7)' : 'rgba(255, 120, 100, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y - 22, 7, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFireflies(ctx, game, t) {
  for (const f of game.fireflies) {
    const pulse = 0.6 + 0.4 * Math.sin(f.phase * 1.5 + t);
    glow(ctx, f.x, f.y, 34 * pulse, PALETTE.firefly, 0.48);
    glow(ctx, f.x, f.y, 12 * pulse, '#fff6cf', 0.75);
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 2.6, 0, TAU);
    ctx.fill();
    // A short comet tail of light behind the insect.
    for (let k = 1; k <= 3; k++) {
      ctx.fillStyle = rgba('#ffe9a3', 0.28 / k);
      ctx.beginPath();
      ctx.arc(f.x - f.vx * k * 0.22, f.y - f.vy * k * 0.22, 1.4, 0, TAU);
      ctx.fill();
    }
  }
}

function drawRain(ctx, game, t) {
  if (game.weatherNow !== 'Rain') return;
  ctx.strokeStyle = 'rgba(150, 190, 255, 0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173 + t * 220) % (LAYOUT.garden.w)) + LAYOUT.garden.x;
    const y = LAYOUT.garden.y + ((i * 97 + t * 380) % LAYOUT.garden.h);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 13);
    ctx.stroke();
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = 1 - p.age / p.life;
    ctx.fillStyle = rgba(p.color, Math.max(0, a));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a, 0, TAU);
    ctx.fill();
  }
}

/* ------------------------------------------------------------- gardener */

export function drawGardener(ctx, game, x, feetY, t) {
  const bob = Math.sin(t * 1.6) * 1.2;
  const y = feetY + bob;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, feetY + 2, 26, 7, 0, 0, TAU);
  ctx.fill();

  // Boots and legs.
  ctx.fillStyle = '#2c2418';
  ctx.fillRect(x - 13, y - 20, 10, 20);
  ctx.fillRect(x + 4, y - 20, 10, 20);
  ctx.fillStyle = '#1c1710';
  roundRect(ctx, x - 16, y - 5, 15, 6, 3);
  ctx.fill();
  roundRect(ctx, x + 3, y - 5, 15, 6, 3);
  ctx.fill();

  // Coat.
  const coat = ctx.createLinearGradient(x, y - 62, x, y - 16);
  coat.addColorStop(0, '#3f7d5a');
  coat.addColorStop(1, '#22503a');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 19, y - 18);
  ctx.quadraticCurveTo(x - 22, y - 50, x - 11, y - 60);
  ctx.lineTo(x + 11, y - 60);
  ctx.quadraticCurveTo(x + 22, y - 50, x + 19, y - 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 2, y - 58);
  ctx.lineTo(x - 2, y - 22);
  ctx.stroke();

  // Head + wide hat.
  ctx.fillStyle = '#e8c79a';
  ctx.beginPath();
  ctx.arc(x, y - 68, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(x - 3, y - 69, 1.3, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 3, y - 69, 1.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a6a3a';
  ctx.beginPath();
  ctx.ellipse(x, y - 76, 24, 6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a07c45';
  ctx.beginPath();
  ctx.ellipse(x - 2, y - 81, 12, 7, 0, Math.PI, TAU);
  ctx.fill();
  glow(ctx, x + 12, y - 80, 8, '#ffe9a3', 0.6);

  // Arm and watering can, held out over the bed.
  const tilt = game.tool === 'can' ? Math.sin(t * 7) * 0.12 - 0.15 : 0;
  ctx.save();
  ctx.translate(x + 14, y - 44);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#3f7d5a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(10, 6, 18, 14);
  ctx.stroke();
  ctx.fillStyle = '#c8d2dd';
  roundRect(ctx, 16, 8, 17, 15, 4);
  ctx.fill();
  ctx.strokeStyle = '#8c99a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(24, 8, 7, Math.PI, TAU);
  ctx.stroke();
  ctx.fillStyle = '#aab6c4';
  ctx.beginPath();
  ctx.moveTo(33, 14);
  ctx.lineTo(44, 8);
  ctx.lineTo(46, 12);
  ctx.lineTo(35, 19);
  ctx.closePath();
  ctx.fill();
  if (game.tool === 'can') {
    ctx.strokeStyle = 'rgba(150, 210, 255, 0.85)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const dy = 14 + ((t * 90 + i * 14) % 26);
      ctx.beginPath();
      ctx.moveTo(46, dy);
      ctx.lineTo(45, dy + 6);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();
}

/* ---------------------------------------------------------------- scene */

/** Park the fireflies in believable, repeatable spots — used by the staged screenshots. */
export function settlePositions(game) {
  const spots = [
    [322, 190], [520, 158], [706, 210], [882, 168],
    [366, 332], [612, 300], [780, 366], [948, 322],
    [420, 512], [640, 548], [836, 500],
  ];
  game.fireflies.forEach((f, i) => {
    const p = spots[i % spots.length];
    f.x = p[0];
    f.y = p[1];
    f.vx = 0;
    f.vy = 0;
  });
  game.time = 4.2;
}

export function drawScene(ctx, game, view) {
  const t = game.time;
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, game, t);
  drawGardenGround(ctx, game, t);

  for (let i = 0; i < BEDS; i++) {
    drawBed(ctx, game, i, game.beds[i], BED_RECTS[i], view.hoverBed === i, t);
  }

  drawPests(ctx, game, t);
  drawFireflies(ctx, game, t);
  drawParticles(ctx, game);

  // The gardener stands at the front of the plot with the can in hand.
  drawGardener(ctx, game, 952, 636, t);

  // Net cursor when one is held.
  if (view.mouse && game.heldFirefly) {
    ctx.strokeStyle = rgba('#ffe9a3', 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(view.mouse.x, view.mouse.y, 16, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(view.mouse.x + 11, view.mouse.y + 11);
    ctx.lineTo(view.mouse.x + 24, view.mouse.y + 24);
    ctx.stroke();
  }

  drawRain(ctx, game, t);

  // Corner vignette keeps the beds the hero.
  const vig = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 780);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 4, 12, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
