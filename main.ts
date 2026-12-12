// The Brinegate Cartographer — hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the grader's /output
// (MAKEFUN_OUTPUT_DIR stands in for it locally) and writes dossier.json with the
// kit's buildDossier from vendor/makefun-game.ts. Files are written fresh with
// world-readable modes; /output itself is never removed, renamed or chmodded,
// because the grader mounts it root-owned and only its contents are ours.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(sourceDir: string, targetDir: string): number {
  mkdirSync(targetDir, { recursive: true });
  chmodSync(targetDir, 0o755);
  let copied = 0;
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(from, to);
    } else if (entry.isFile()) {
      // Write the bytes into a fresh file rather than copying modes across:
      // the repository arrives read-only (0444) in the grader, and every file
      // left in /output must stay readable by the grader's own user (0644).
      writeFileSync(to, readFileSync(from));
      chmodSync(to, 0o644);
      copied++;
    }
  }
  return copied;
}

mkdirSync(out, { recursive: true });
const gameFiles = copyTree(join(here, 'game'), join(out, 'game'));
let shotFiles = 0;
if (existsSync(join(here, 'screenshots'))) {
  shotFiles = copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
}

// The scorer's caps, as the kit's starter names them: the dossier text is shaped
// by text_max_bytes, the rest refuse an entry the gate would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  chmodSync(join(out, 'dossier.json'), 0o644);
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(
    'brinegate: handed in ' + gameFiles + ' game files, ' + shotFiles +
    ' screenshots, dossier.json ' + dossierBytes + ' bytes -> ' +
    relative(process.cwd(), out).split(sep).join('/'),
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error('brinegate: dossier refused: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
