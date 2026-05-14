// Static demo data — 8 kindergartens, 8 cameras each, 3 detection types.
// Matches PoC scope from SPEC.md §10.

export const KINDERGARTENS = [
  { id: '042', name: 'גן דבורה' },
  { id: '043', name: 'גן עמית' },
  { id: '044', name: 'גן יונתן' },
  { id: '045', name: 'גן מירב' },
  { id: '046', name: 'גן טל' },
  { id: '047', name: 'גן שרית' },
  { id: '048', name: 'גן נועה' },
  { id: '049', name: 'גן ארבל' },
];

// Backward compat — simulator references KINDERGARTEN (singular)
export const KINDERGARTEN = KINDERGARTENS[0];

// Camera templates shared across all kindergartens
const CAMERA_TEMPLATES = [
  { suffix: 'CAM01', name: 'חדר אוכל',    scene: 'dining',   bg: '#FEF3C7' },
  { suffix: 'CAM02', name: 'חצר משחקים', scene: 'yard',     bg: '#DBEAFE' },
  { suffix: 'CAM03', name: 'חדר משחקים', scene: 'playroom', bg: '#FCE7F3' },
  { suffix: 'CAM04', name: 'כיתה א',      scene: 'class',    bg: '#D1FAE5' },
  { suffix: 'CAM05', name: 'כיתה ב',      scene: 'class',    bg: '#EDE9FE' },
  { suffix: 'CAM06', name: 'מסדרון',      scene: 'corridor', bg: '#E5E7EB', offline: true },
  { suffix: 'CAM07', name: 'פינת קריאה',  scene: 'reading',  bg: '#FED7AA' },
  { suffix: 'CAM08', name: 'כניסה',       scene: 'entrance', bg: '#CFFAFE', offline: true },
];

// All cameras across all kindergartens
export const ALL_CAMERAS = KINDERGARTENS.flatMap(kg =>
  CAMERA_TEMPLATES.map(t => ({
    id: kg.id === '042' ? t.suffix : `${kg.id}-${t.suffix}`,
    name: t.name,
    scene: t.scene,
    bg: t.bg,
    offline: t.offline || false,
    kindergartenId: kg.id,
  }))
);

// Legacy alias for KG-042 — kept so older code paths keep compiling.
// New code should reach for ALL_CAMERAS so multi-KG simulation works.
export const CAMERAS = ALL_CAMERAS.filter(c => c.kindergartenId === '042');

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
// In production, events come from real cameras. For the demo we replay this
// script — one event per kindergarten, spaced ~25-30 s apart so the
// supervisor has time to switch KG tabs and watch each one play through.
//
// The cameraId on each row must match a clip in server/videos/ so the
// dashboard shows the real recorded incident (with frames the customer
// recognises) when the event fires.
export const EVENT_SCHEDULE = [
  { atSec:   8, cameraId: 'CAM03',     typeId: 'ARM_GRAB',  baseConfidence: 0.84 }, // גן דבורה
  { atSec:  35, cameraId: '043-CAM03', typeId: 'ARM_GRAB',  baseConfidence: 0.79 }, // גן עמית
  { atSec:  62, cameraId: '044-CAM03', typeId: 'ARM_GRAB',  baseConfidence: 0.87 }, // גן יונתן
  { atSec:  90, cameraId: '045-CAM03', typeId: 'ARM_GRAB',  baseConfidence: 0.82 }, // גן מירב
  { atSec: 120, cameraId: '046-CAM03', typeId: 'ARM_GRAB',  baseConfidence: 0.81 }, // גן טל
  { atSec: 150, cameraId: '047-CAM02', typeId: 'FALL',      baseConfidence: 0.88 }, // גן שרית
  { atSec: 180, cameraId: '048-CAM02', typeId: 'PHONE_USE', baseConfidence: 0.74 }, // גן נועה
  { atSec: 210, cameraId: '049-CAM03', typeId: 'ARM_GRAB',  baseConfidence: 0.85 }, // גן ארבל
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
