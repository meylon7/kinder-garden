// Express server: REST + SSE + mock Nx Witness thumbnails.

import cors from 'cors';
import express from 'express';
import { CAMERAS, EVENT_TYPES, KINDERGARTEN } from './data.mjs';
import { renderFrame } from './frames.mjs';
import { getActiveEventOnCamera, getStartedAt, getWhatsApps, startSimulator } from './simulator.mjs';
import { getCameraStatus, getEvent, listEvents, subscribe, updateEvent } from './store.mjs';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, uptimeSec: Math.floor((Date.now() - getStartedAt()) / 1000) });
});

app.get('/api/kindergarten', (_req, res) => {
  res.json(KINDERGARTEN);
});

app.get('/api/cameras', (_req, res) => {
  res.json(CAMERAS.map(c => ({
    ...c,
    status: getCameraStatus(c.id),
  })));
});

app.get('/api/event-types', (_req, res) => {
  res.json(Object.values(EVENT_TYPES));
});

app.get('/api/events', (_req, res) => {
  res.json(listEvents());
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

// Mock Nx Witness thumbnail endpoint. In production this would proxy to:
//   GET http://nx-server/ec2/cameraThumbnail?cameraId=...&time=latest
app.get('/api/cameras/:id/thumbnail', (req, res) => {
  const camera = CAMERAS.find(c => c.id === req.params.id);
  if (!camera) return res.status(404).send('camera not found');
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
  console.log(`[server] kindergarten=${KINDERGARTEN.name} cameras=${CAMERAS.length}`);
  startSimulator();
});
