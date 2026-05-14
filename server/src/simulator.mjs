// Replays the deterministic event schedule. Each scheduled event walks
// through the AI pipeline stages, emits SSE updates, and finally fires a
// "WhatsApp" mock message.

import { ALL_CAMERAS, EVENT_SCHEDULE, EVENT_TYPES, KINDERGARTENS, PIPELINE_TIMING, nextEventId } from './data.mjs';
import { addEvent, nextEventNumber, setCameraStatus, updateEvent } from './store.mjs';
import { mulberry32, hashSeed } from './prng.mjs';

let startedAt = Date.now();
const activeByCameraId = new Map(); // cameraId -> activeEvent (for frame rendering)
const sentWhatsApps = []; // newest first

export function getStartedAt() {
  return startedAt;
}

export function getActiveEventOnCamera(cameraId) {
  return activeByCameraId.get(cameraId) || null;
}

export function getWhatsApps() {
  return sentWhatsApps;
}

function dispatchWhatsApp(evt) {
  const camera = ALL_CAMERAS.find(c => c.id === evt.cameraId);
  const kg = KINDERGARTENS.find(k => k.id === camera.kindergartenId);
  const evtType = EVENT_TYPES[evt.typeId];
  const time = new Date(evt.detectedAt).toLocaleTimeString('he-IL', { hour12: false });
  const msg = {
    id: `WA-${evt.id}`,
    eventId: evt.id,
    to: '+972-50-123-4567',  // mock supervisor number
    sentAt: Date.now(),
    body: [
      '⚠ התראת בטיחות',
      `גן: ${kg.name}`,
      `מצלמה: ${camera.name}`,
      `אירוע: ${evtType.label}`,
      `זמן: ${time}`,
      `ביטחון: ${Math.round(evt.confidence * 100)}%`,
      `לצפייה: http://localhost:5173/event/${evt.id}`,
    ].join('\n'),
  };
  sentWhatsApps.unshift(msg);
  return msg;
}

function startScheduledEvent(scheduled) {
  const evtType = EVENT_TYPES[scheduled.typeId];
  const camera = ALL_CAMERAS.find(c => c.id === scheduled.cameraId);
  if (!camera) {
    console.warn(`[simulator] scheduled event for unknown camera ${scheduled.cameraId} — skipping`);
    return;
  }
  const idNum = nextEventNumber();
  const id = nextEventId(new Date().getFullYear(), idNum);

  const rng = mulberry32(hashSeed(id));
  const layer1Confidence = +(0.50 + rng() * 0.20).toFixed(2);
  const finalConfidence = +(scheduled.baseConfidence + (rng() - 0.5) * 0.06).toFixed(2);

  const now = Date.now();
  const evt = {
    id,
    cameraId: camera.id,
    cameraName: camera.name,
    kindergartenId: camera.kindergartenId,
    typeId: evtType.id,
    typeLabel: evtType.label,
    severity: evtType.severity,
    stage: 'detected',          // detected → analyzing → confirmed → alerted
    detectedAt: now,
    layer1At: now,
    layer2At: null,
    alertedAt: null,
    confidence: layer1Confidence,
    layer1Confidence,
    layer1Method: evtType.layer1Method,
    layer2Method: evtType.layer2Method,
    layer2Reasoning: null,
    feedback: null,             // 'approved' | 'rejected' | null
    feedbackAt: null,
    feedbackNote: null,
    whatsAppSent: false,
  };

  activeByCameraId.set(camera.id, { typeId: evt.typeId, stage: 'detected' });
  setCameraStatus(camera.id, { layer1Active: true, layer2Active: false });
  addEvent(evt);

  // Stage 2: Layer 2 starts analyzing
  setTimeout(() => {
    activeByCameraId.set(camera.id, { typeId: evt.typeId, stage: 'analyzing' });
    setCameraStatus(camera.id, { layer1Active: true, layer2Active: true });
    updateEvent(evt.id, { stage: 'analyzing' });
  }, PIPELINE_TIMING.layer1DelaySec * 1000);

  // Stage 3: Layer 2 confirms
  setTimeout(() => {
    const reasoning = layer2ReasoningFor(evt.typeId, finalConfidence);
    activeByCameraId.set(camera.id, { typeId: evt.typeId, stage: 'confirmed' });
    setCameraStatus(camera.id, { layer1Active: true, layer2Active: false });
    updateEvent(evt.id, {
      stage: 'confirmed',
      confidence: finalConfidence,
      layer2At: Date.now(),
      layer2Reasoning: reasoning,
    });
  }, (PIPELINE_TIMING.layer1DelaySec + PIPELINE_TIMING.layer2DelaySec) * 1000);

  // Stage 4: Alert dispatched (only if confidence >= threshold)
  setTimeout(() => {
    const wa = dispatchWhatsApp({ ...evt, confidence: finalConfidence });
    activeByCameraId.set(camera.id, { typeId: evt.typeId, stage: 'alerted' });
    setCameraStatus(camera.id, { layer1Active: false, layer2Active: false });
    updateEvent(evt.id, {
      stage: 'alerted',
      alertedAt: Date.now(),
      whatsAppSent: true,
      whatsAppBody: wa.body,
    });

    // Clear activity overlay after a few more seconds so the camera looks normal again
    setTimeout(() => {
      activeByCameraId.delete(camera.id);
    }, 6000);
  }, (PIPELINE_TIMING.layer1DelaySec + PIPELINE_TIMING.layer2DelaySec + PIPELINE_TIMING.alertDelaySec) * 1000);
}

function layer2ReasoningFor(typeId, confidence) {
  const pct = Math.round(confidence * 100);
  switch (typeId) {
    case 'ARM_GRAB':
      return `VLM זיהה תנוחת זרוע אוחזת + הבעת פנים מודאגת אצל הילד. הקשר מאשר אחיזה לא עדינה (ביטחון ${pct}%).`;
    case 'FALL':
      return `VLM אישר שינוי גובה לא רצוני + תנוחת גוף שטוחה ללא תמיכה. לא ישיבה רצונית (ביטחון ${pct}%).`;
    case 'PHONE_USE':
      return `VLM זיהה טלפון ביד מבוגר + מבט מתמשך במסך מעל 22 שניות + ילדים ללא השגחה פעילה (ביטחון ${pct}%).`;
    default:
      return `VLM אישר את החשד עם ביטחון ${pct}%.`;
  }
}

let intervalId = null;
const fired = new Set();

export function resetSimulator() {
  if (intervalId) clearInterval(intervalId);
  intervalId = null;
  fired.clear();
  activeByCameraId.clear();
  sentWhatsApps.splice(0);
  startedAt = Date.now();
  startSimulator();
}

export function startSimulator() {
  if (intervalId) return;
  intervalId = setInterval(() => {
    const elapsedSec = (Date.now() - startedAt) / 1000;
    for (const sched of EVENT_SCHEDULE) {
      const key = `${sched.atSec}:${sched.cameraId}`;
      if (!fired.has(key) && elapsedSec >= sched.atSec) {
        fired.add(key);
        startScheduledEvent(sched);
      }
    }
  }, 500);
  console.log('[simulator] started — schedule has', EVENT_SCHEDULE.length, 'events');
}
