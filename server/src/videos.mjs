// Per-camera video clips. Each online camera maps to one MP4 in server/videos/
// (e.g. cam03.mp4). Frames are pre-extracted to server/frames/CAM03/000.jpg etc.
// at 1 frame per FRAME_INTERVAL_SEC seconds — see extract-frames.mjs.
//
// Returns sorted absolute paths for a camera, or [] if no frames exist —
// caller falls back to the SVG renderer.

import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FRAMES_DIR = resolve(here, '..', 'frames');

export const FRAME_INTERVAL_SEC = 2; // must match extract-frames.mjs

const cache = new Map(); // cameraId → string[]

export function getCameraFrames(cameraId) {
  if (cache.has(cameraId)) return cache.get(cameraId);
  const dir = join(FRAMES_DIR, cameraId);
  if (!existsSync(dir)) {
    cache.set(cameraId, []);
    return [];
  }
  const files = readdirSync(dir)
    .filter(f => f.endsWith('.jpg'))
    .sort()
    .map(f => join(dir, f));
  cache.set(cameraId, files);
  return files;
}
