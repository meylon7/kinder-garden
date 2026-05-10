// Express server: REST + SSE + mock Nx Witness thumbnails.

import cors from 'cors';
import express from 'express';
import { ALL_CAMERAS, CAMERAS, EVENT_TYPES, KINDERGARTENS, KINDERGARTEN } from './data.mjs';
import { renderFrame } from './frames.mjs';
import { getActiveEventOnCamera, getStartedAt, getWhatsApps, resetSimulator, startSimulator } from './simulator.mjs';
import { getCameraStatus, getCurrentReviewableEvent, getEvent, listEvents, resetStore, subscribe, updateEvent } from './store.mjs';
import { FRAME_INTERVAL_SEC, getCameraFrames } from './videos.mjs';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, uptimeSec: Math.floor((Date.now() - getStartedAt()) / 1000) });
});

app.get('/api/kindergartens', (_req, res) => {
  res.json(KINDERGARTENS);
});

// Legacy single-kindergarten endpoint (kept for backward compat)
app.get('/api/kindergarten', (_req, res) => {
  res.json(KINDERGARTEN);
});

app.get('/api/cameras', (req, res) => {
  const kg = req.query.kg || '042';
  const cameras = ALL_CAMERAS.filter(c => c.kindergartenId === kg);
  res.json(cameras.map(c => ({
    ...c,
    status: getCameraStatus(c.id),
  })));
});

app.get('/api/event-types', (_req, res) => {
  res.json(Object.values(EVENT_TYPES));
});

app.get('/api/events', (req, res) => {
  const kg = req.query.kg;
  const allEvents = listEvents();
  if (!kg) return res.json(allEvents);
  const kgCameraIds = new Set(ALL_CAMERAS.filter(c => c.kindergartenId === kg).map(c => c.id));
  res.json(allEvents.filter(e => kgCameraIds.has(e.cameraId)));
});

app.get('/api/events/:id', (req, res) => {
  const evt = getEvent(req.params.id);
  if (!evt) return res.status(404).json({ error: 'not found' });
  res.json(evt);
});

app.post('/api/events/:id/feedback', (req, res) => {
  const { decision, note } = req.body || {};
  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'decision must be "approved" or "rejected"' });
  }
  const evt = updateEvent(req.params.id, {
    feedback: decision,
    feedbackAt: Date.now(),
    feedbackNote: note || null,
  });
  if (!evt) return res.status(404).json({ error: 'not found' });
  res.json(evt);
});

app.get('/api/whatsapp', (_req, res) => {
  res.json(getWhatsApps());
});

app.post('/api/reset', (_req, res) => {
  resetStore();
  resetSimulator();
  res.json({ ok: true, startedAt: getStartedAt() });
});

// Mock Nx Witness thumbnail endpoint. In production this would proxy to:
//   GET http://nx-server/ec2/cameraThumbnail?cameraId=...&time=latest
//
// Every online camera plays a real video clip on a loop (driven by server
// uptime). When an event is open for review on the camera, the clip rewinds
// to frame 0 and plays through (clamped to its last frame) for the duration
// of the review. After feedback the camera returns to the idle loop. If no
// clip is provided for a camera, falls back to the SVG renderer.
app.get('/api/cameras/:id/thumbnail', (req, res) => {
  const camera = CAMERAS.find(c => c.id === req.params.id);
  if (!camera) return res.status(404).send('camera not found');

  const frames = getCameraFrames(camera.id);
  if (frames.length > 0) {
    const reviewable = getCurrentReviewableEvent(camera.id);
    let idx;
    if (reviewable) {
      idx = Math.min(
        frames.length - 1,
        Math.floor((Date.now() - reviewable.detectedAt) / (FRAME_INTERVAL_SEC * 1000))
      );
    } else {
      const elapsedFrames = Math.floor((Date.now() - getStartedAt()) / (FRAME_INTERVAL_SEC * 1000));
      idx = ((elapsedFrames % frames.length) + frames.length) % frames.length;
    }
    res.set('Content-Type', 'image/jpeg');
    res.set('Cache-Control', 'no-store');
    return res.sendFile(frames[idx]);
  }

  const tickSec = Math.floor((Date.now() - getStartedAt()) / 1000);
  const svg = renderFrame({
    camera,
    tickSec,
    activeEvent: getActiveEventOnCamera(camera.id),
    now: new Date(),
  });
  res.set('Content-Type', 'image/svg+xml');
  res.set('Cache-Control', 'no-store');
  res.send(svg);
});

// SSE — push live updates to dashboard
app.get('/api/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ kind: 'hello', startedAt: getStartedAt() })}\n\n`);

  const send = (chunk) => res.write(chunk);
  const unsubscribe = subscribe(send);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

app.listen(PORT, () => {
  console.log(`[server] AI Safety Monitoring API listening on http://localhost:${PORT}`);
  console.log(`[server] kindergartens=${KINDERGARTENS.length} cameras=${ALL_CAMERAS.length}`);
  startSimulator();
});
