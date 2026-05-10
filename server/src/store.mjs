// In-memory event store + SSE pub/sub. Reset on server restart.

const subscribers = new Set();
const events = []; // newest first
let counter = 4820; // EVT counter starts here so first ID = EVT-2026-04821 (matches SPEC §6.1)

export function resetStore() {
  events.splice(0);
  counter = 4820;
  cameraStatus.clear();
  emit({ kind: 'reset' });
}

export function nextEventNumber() {
  counter += 1;
  return counter;
}

export function addEvent(evt) {
  events.unshift(evt);
  emit({ kind: 'event:new', event: evt });
  return evt;
}

export function updateEvent(id, patch) {
  const evt = events.find(e => e.id === id);
  if (!evt) return null;
  Object.assign(evt, patch);
  emit({ kind: 'event:update', event: evt });
  return evt;
}

export function getEvent(id) {
  return events.find(e => e.id === id) || null;
}

export function listEvents() {
  return events;
}

// Most-recent event on a given camera that is still "open" for review
// (not yet alerted-and-given-feedback). Mirrors the client-side filter in
// CameraGrid.tsx so the thumbnail endpoint can keep serving a real video
// frame for as long as the user can interact with the alert.
export function getCurrentReviewableEvent(cameraId) {
  return events.find(e =>
    e.cameraId === cameraId &&
    !(e.stage === 'alerted' && e.feedback)
  ) || null;
}

export function subscribe(send) {
  subscribers.add(send);
  return () => subscribers.delete(send);
}

function emit(payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const send of subscribers) {
    try { send(data); } catch { /* dropped client */ }
  }
}

// Pipeline status per camera (for the "what's the AI looking at right now" indicator).
const cameraStatus = new Map(); // cameraId -> { layer1Active, layer2Active, lastTickAt }

export function setCameraStatus(cameraId, status) {
  cameraStatus.set(cameraId, { ...cameraStatus.get(cameraId), ...status });
  emit({ kind: 'camera:status', cameraId, status: cameraStatus.get(cameraId) });
}

export function getCameraStatus(cameraId) {
  return cameraStatus.get(cameraId) || { layer1Active: false, layer2Active: false };
}
