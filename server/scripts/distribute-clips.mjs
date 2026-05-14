// Copy + rename source clips from client/src/video_sample/ into
// server/videos/, named so extract-frames.mjs picks them up correctly
// for every kindergarten.
//
// Filename convention (extract-frames recognises both):
//   cam<NN>.mp4              → frames/CAM<NN>/         (KG-042, legacy)
//   <KG>-cam<NN>.mp4         → frames/<KG>-CAM<NN>/    (any other KG)
//
// Runs from `npm run distribute-clips` and as part of `postinstall`.
// No-ops gracefully when the source dir doesn't exist or is empty —
// the demo always falls back to SVG when a camera has no clip.

import { copyFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = resolve(here, '..');
const REPO_ROOT = resolve(SERVER_ROOT, '..');
const SRC = join(REPO_ROOT, 'client', 'src', 'video_sample');
const DEST = join(SERVER_ROOT, 'videos');

// Pull the time portion out of the WhatsApp filename so we can refer to it
// by something readable in the plan below.
//   "WhatsApp Video 2026-05-07 at 18.24.44.mp4"     → "18.24.44"
//   "WhatsApp Video 2026-05-11 at 11.44.03 (1).mp4" → "11.44.03 (1)"
function slugOf(filename) {
  const m = filename.match(/at\s+(.+)\.mp4$/i);
  return m ? m[1] : filename;
}

// Mapping plan — every source clip is placed on exactly one camera.
// Event clips (May-11 series with the red annotation boxes) sit on the
// camera that fires its event in EVENT_SCHEDULE. Idle clips fill out the
// surrounding cameras so the dashboard never looks empty.
const PLAN = [
  // KG-042 גן דבורה — ARM_GRAB on CAM03 @ t=8
  { slug: '18.24.57',     kg: '042', cam: '01', role: 'dining' },
  { slug: '18.24.47',     kg: '042', cam: '02', role: 'yard' },
  { slug: '11.43.13',     kg: '042', cam: '03', role: 'EVENT_ARM_GRAB' },
  { slug: '18.24.53',     kg: '042', cam: '04', role: 'class' },
  { slug: '18.24.44',     kg: '042', cam: '07', role: 'reading' },
  // KG-043 גן עמית — ARM_GRAB on CAM03 @ t=35
  { slug: '18.24.55',     kg: '043', cam: '01', role: 'play' },
  { slug: '18.24.58',     kg: '043', cam: '02', role: 'yard' },
  { slug: '11.44.03',     kg: '043', cam: '03', role: 'EVENT_ARM_GRAB' },
  // KG-044 גן יונתן — ARM_GRAB on CAM03 @ t=62
  { slug: '18.24.50',     kg: '044', cam: '02', role: 'yard' },
  { slug: '11.44.02',     kg: '044', cam: '03', role: 'EVENT_ARM_GRAB' },
  // KG-045 גן מירב — ARM_GRAB on CAM03 @ t=90
  { slug: '11.44.04',     kg: '045', cam: '03', role: 'EVENT_ARM_GRAB' },
  { slug: '11.44.04 (1)', kg: '045', cam: '07', role: 'reading' },
  // KG-046 גן טל — ARM_GRAB on CAM03 @ t=120
  { slug: '11.44.21',     kg: '046', cam: '02', role: 'yard' },
  { slug: '11.44.22',     kg: '046', cam: '03', role: 'EVENT_ARM_GRAB' },
  { slug: '11.44.23',     kg: '046', cam: '07', role: 'reading' },
  // KG-047 גן שרית — FALL on CAM02 @ t=150
  { slug: '11.43.28',     kg: '047', cam: '02', role: 'EVENT_FALL' },
  { slug: '11.44.03 (1)', kg: '047', cam: '07', role: 'reading' },
  // KG-048 גן נועה — PHONE_USE on CAM02 @ t=180
  { slug: '11.44.01 (1)', kg: '048', cam: '02', role: 'EVENT_PHONE_USE' },
  { slug: '11.44.03 (2)', kg: '048', cam: '07', role: 'reading' },
  // KG-049 גן ארבל — ARM_GRAB on CAM03 @ t=210
  { slug: '11.44.01',     kg: '049', cam: '03', role: 'EVENT_ARM_GRAB' },
];

function main() {
  if (!existsSync(SRC)) {
    console.log(`[distribute-clips] source dir not found: ${SRC} — skipping (demo will use SVG fallback).`);
    return;
  }
  const srcFiles = readdirSync(SRC).filter(f => f.toLowerCase().endsWith('.mp4'));
  if (srcFiles.length === 0) {
    console.log('[distribute-clips] no MP4 files in client/src/video_sample/ — skipping.');
    return;
  }
  const bySlug = new Map(srcFiles.map(f => [slugOf(f), join(SRC, f)]));

  // Clean only the .mp4s in DEST — preserve any .gitkeep or notes there.
  if (existsSync(DEST)) {
    for (const f of readdirSync(DEST)) {
      if (f.toLowerCase().endsWith('.mp4')) rmSync(join(DEST, f));
    }
  } else {
    mkdirSync(DEST, { recursive: true });
  }

  let copied = 0;
  const usedSlugs = new Set();
  const missing = [];
  for (const p of PLAN) {
    const src = bySlug.get(p.slug);
    if (!src) { missing.push(p.slug); continue; }
    const destName = p.kg === '042' ? `cam${p.cam}.mp4` : `${p.kg}-cam${p.cam}.mp4`;
    copyFileSync(src, join(DEST, destName));
    usedSlugs.add(p.slug);
    copied++;
  }

  const unused = [...bySlug.keys()].filter(s => !usedSlugs.has(s));
  console.log(`[distribute-clips] copied ${copied} clips into ${DEST}`);
  if (missing.length) console.warn(`[distribute-clips] MISSING (slugs not found): ${missing.join(', ')}`);
  if (unused.length) console.warn(`[distribute-clips] UNUSED (in src but not mapped): ${unused.join(', ')}`);
}

main();
