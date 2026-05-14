// Pre-extracts JPEG frames from per-camera MP4 clips placed in server/videos/.
// Each MP4 named camNN.mp4 → frames/CAMNN/000.jpg, 001.jpg, ...
// One frame per FRAME_INTERVAL_SEC seconds (matches client polling cadence).
//
// Runs as `npm run extract-frames` (or automatically as postinstall).
// No-ops gracefully if videos/ is empty or ffmpeg-static is missing —
// the demo always falls back to SVG when no real clips are provided.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = resolve(here, '..');
const VIDEOS_DIR = join(SERVER_ROOT, 'videos');
const FRAMES_DIR = join(SERVER_ROOT, 'frames');

const FRAME_INTERVAL_SEC = 2;
const JPEG_QUALITY = 4; // 2 (best) – 31 (worst)

// camNN.mp4              ↔ CAMNN folder         (KG-042, the legacy KG)
// <KG>-camNN.mp4         ↔ <KG>-CAMNN folder    (any other KG)
function cameraIdFromFilename(filename) {
  const m = /^(?:(\d{3})-)?cam(\d{2})\.mp4$/i.exec(filename);
  if (!m) return null;
  return m[1] ? `${m[1]}-CAM${m[2]}` : `CAM${m[2]}`;
}

async function loadFfmpegPath() {
  try {
    const mod = await import('ffmpeg-static');
    return mod.default || mod;
  } catch {
    return null;
  }
}

function runFfmpeg(ffmpegPath, args) {
  return new Promise((resolveP, rejectP) => {
    const child = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', d => { stderr += d.toString(); });
    child.on('error', rejectP);
    child.on('close', code => {
      if (code === 0) resolveP();
      else rejectP(new Error(`ffmpeg exited ${code}\n${stderr}`));
    });
  });
}

async function extractOne(ffmpegPath, videoPath, outDir) {
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  await runFfmpeg(ffmpegPath, [
    '-y',
    '-i', videoPath,
    '-vf', `fps=1/${FRAME_INTERVAL_SEC}`,
    '-q:v', String(JPEG_QUALITY),
    join(outDir, '%03d.jpg'),
  ]);
  return readdirSync(outDir).filter(f => f.endsWith('.jpg')).length;
}

async function main() {
  if (!existsSync(VIDEOS_DIR)) {
    mkdirSync(VIDEOS_DIR, { recursive: true });
    console.log(`[extract-frames] created empty ${VIDEOS_DIR} — drop camNN.mp4 files and re-run.`);
    return;
  }
  const files = readdirSync(VIDEOS_DIR).filter(f => f.toLowerCase().endsWith('.mp4'));
  if (files.length === 0) {
    console.log('[extract-frames] no MP4 files in server/videos/ — skipping (demo will use SVG fallback).');
    return;
  }

  const ffmpegPath = await loadFfmpegPath();
  if (!ffmpegPath) {
    console.warn('[extract-frames] ffmpeg-static not installed — skipping. Run `npm install` in server/.');
    return;
  }

  mkdirSync(FRAMES_DIR, { recursive: true });

  for (const file of files) {
    const cameraId = cameraIdFromFilename(file);
    if (!cameraId) {
      console.warn(`[extract-frames] skipping ${file} — expected camNN.mp4 or KGG-camNN.mp4 (e.g. cam03.mp4, 047-cam02.mp4).`);
      continue;
    }
    const inPath = join(VIDEOS_DIR, file);
    const outDir = join(FRAMES_DIR, cameraId);
    const sizeMb = (statSync(inPath).size / 1024 / 1024).toFixed(1);
    process.stdout.write(`[extract-frames] ${file} (${sizeMb} MB) → frames/${cameraId}/ ... `);
    try {
      const n = await extractOne(ffmpegPath, inPath, outDir);
      console.log(`${n} frames`);
    } catch (err) {
      console.log('failed');
      console.error(err.message);
    }
  }
}

main().catch(err => {
  console.error('[extract-frames] unexpected error:', err.message);
});
