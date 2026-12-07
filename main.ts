// SPDX-License-Identifier: MIT
// Sunset Strikers: the hand-in program for the make.fun soccer bounty.
// Standard library only, Node 22, no network, no install step.
//
// It copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and
// writes /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// using exactly the caps the bounty gate states. It never deletes the
// output folder itself; it only creates it and writes files inside it.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(sourceDir, targetDir) {
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir).sort();
  for (const entry of entries) {
    const source = join(sourceDir, entry);
    const target = join(targetDir, entry);
    const info = statSync(source);
    if (info.isDirectory()) {
      copyTree(source, target);
    } else if (info.isFile()) {
      cpSync(source, target);
    }
  }
}

function main() {
  const gameDir = join(repoRoot, 'game');
  const screenshotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/ is missing from the repository');
  if (!existsSync(screenshotsDir)) throw new Error('screenshots/ is missing from the repository');

  mkdirSync(outputDir, { recursive: true });
  copyTree(gameDir, join(outputDir, 'game'));
  copyTree(screenshotsDir, join(outputDir, 'screenshots'));

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

main();
