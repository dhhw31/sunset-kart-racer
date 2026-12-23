// Sunset Kart Racer — make.fun entry program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus ES modules,
// canvas 2D, procedural art and WebAudio, no network requests). This program
// hands it in: it copies game/ and screenshots/ next to this file into the
// output directory (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally)
// and writes dossier.json there with the vendored make.fun library, which is
// the summary the judge reads alongside the screenshots.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally:
//   node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: dossier text budget, at most 4
// screenshots of at most 256 KiB each, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(`Sunset Kart Racer: dossier.json written (${dossier.length} bytes), ` +
    `game/ copied, ${shots.length} screenshots (${shots.join(', ')}), cover is ${shots[0]}.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every obvious problem at
  // once so a local run shows all of them before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const problem of obviousProblems(out)) console.error(`  ${problem}`);
  process.exitCode = 1;
}

/** Quick local sanity checks mirroring the caps, for a readable refusal list. */
function obviousProblems(dir: string): string[] {
  const problems: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(join(dir, 'game', 'index.html'))) problems.push('game/index.html is missing');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
    return problems;
  }
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shots.length === 0) problems.push('screenshots/ holds no image (first by name is the cover)');
  if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
  for (const name of shots) {
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    if (!/\.(jpe?g|png)$/i.test(name)) problems.push(`screenshots/${name} is not a PNG or JPEG name`);
  }
  return problems;
}
