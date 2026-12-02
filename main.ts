// main.ts — hand the game in: copy game/ and screenshots/ to the output directory and
// write dossier.json with the kit's buildDossier. Run with `node main.ts`.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const root = resolve(import.meta.dirname ?? '.');
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const GAME = join(root, 'game');
const SHOTS = join(root, 'screenshots');

if (!existsSync(join(GAME, 'index.html'))) {
  console.error(`main.ts: no game/index.html under ${root}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  const src = join(root, dir);
  const dest = join(out, dir);
  rmSync(dest, { recursive: true, force: true });
  if (existsSync(src)) cpSync(src, dest, { recursive: true });
}

/** Count what was copied, so a run prints something checkable. */
function countFiles(dir: string): number {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true }).reduce((n, entry) => {
    const p = join(dir, entry.name);
    return n + (entry.isDirectory() ? countFiles(p) : statSync(p).isFile() ? 1 : 0);
  }, 0);
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);

console.log(`main.ts: wrote ${out}`);
console.log(`  game/:        ${countFiles(join(out, 'game'))} files`);
console.log(`  screenshots/: ${countFiles(join(out, 'screenshots'))} files`);
console.log(`  dossier.json: ${dossier.length} bytes`);
