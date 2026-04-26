// Static demo data — 1 kindergarten, 8 cameras, 3 detection types.
// Matches PoC scope from SPEC.md §10.

export const KINDERGARTEN = {
  id: '042',
  name: 'גן דבורה',
};

export const CAMERAS = [
  { id: 'CAM01', name: 'חדר אוכל',     scene: 'dining',   bg: '#FEF3C7' },
  { id: 'CAM02', name: 'חצר משחקים',   scene: 'yard',     bg: '#DBEAFE' },
  { id: 'CAM03', name: 'חדר משחקים',   scene: 'playroom', bg: '#FCE7F3' },
  { id: 'CAM04', name: 'כיתה א',       scene: 'class',    bg: '#D1FAE5' },
  { id: 'CAM05', name: 'כיתה ב',       scene: 'class',    bg: '#EDE9FE' },
  { id: 'CAM06', name: 'מסדרון',       scene: 'corridor', bg: '#E5E7EB' },
  { id: 'CAM07', name: 'פינת קריאה',   scene: 'reading',  bg: '#FED7AA' },
  { id: 'CAM08', name: 'כניסה',        scene: 'entrance', bg: '#CFFAFE' },
];

// 3 detection types per PoC scope.
export const EVENT_TYPES = {
  ARM_GRAB: {
    id: 'ARM_GRAB',
    label: 'אחיזה בזרועות',
    severity: 'high',
    layer1Method: 'YOLO Pose — מהירות יד + מגע זרוע',
    layer2Method: 'VLM — אישור הקשר אלים',
  },
  FALL: {
    id: 'FALL',
    label: 'נפילה ממתקן',
    severity: 'high',
    layer1Method: 'YOLO Pose — שינוי גובה פתאומי',
    layer2Method: 'VLM — אישור נפילה (לא ישיבה רצונית)',
  },
  PHONE_USE: {
    id: 'PHONE_USE',
    label: 'שימוש בטלפון מעל 20 שניות',
    severity: 'medium',
    layer1Method: 'YOLO — זיהוי טלפון בידי מבוגר + טיימר',
    layer2Method: 'VLM — אישור חוסר השגחה פעילה',
  },
};

// Pre-scheduled deterministic event timeline (seconds since server start).
// In production, events come from real cameras. For the demo we replay this script.
export const EVENT_SCHEDULE = [
  { atSec: 12,  cameraId: 'CAM03', typeId: 'ARM_GRAB',  baseConfidence: 0.78 },
  { atSec: 48,  cameraId: 'CAM04', typeId: 'PHONE_USE', baseConfidence: 0.86 },
  { atSec: 95,  cameraId: 'CAM02', typeId: 'FALL',      baseConfidence: 0.91 },
  { atSec: 150, cameraId: 'CAM01', typeId: 'ARM_GRAB',  baseConfidence: 0.72 },
  { atSec: 210, cameraId: 'CAM07', typeId: 'PHONE_USE', baseConfidence: 0.81 },
  { atSec: 280, cameraId: 'CAM05', typeId: 'FALL',      baseConfidence: 0.88 },
  { atSec: 350, cameraId: 'CAM03', typeId: 'PHONE_USE', baseConfidence: 0.69 },
  { atSec: 420, cameraId: 'CAM02', typeId: 'ARM_GRAB',  baseConfidence: 0.83 },
];

// Compressed pipeline timing for demo purposes (real spec: 5–15s + 20–40s).
export const PIPELINE_TIMING = {
  layer1DelaySec: 4,   // Suspicion → Layer 1 fires
  layer2DelaySec: 7,   // Layer 1 → Layer 2 confirms
  alertDelaySec: 3,    // Layer 2 → Alert dispatched
};

export function nextEventId(year, counter) {
  return `EVT-${year}-${String(counter).padStart(5, '0')}`;
}
