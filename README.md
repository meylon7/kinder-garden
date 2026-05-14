# מערכת ניטור AI לבטיחות בגני ילדים — PoC

הדגמת היתכנות ללקוח **דני אלבז** (רשת של 40 גנים, 320+ מצלמות) של מערכת AI שמתחברת ל-Nx Witness הקיים ומוסיפה שכבת ניטור חכם — ללא שינוי בתשתית.

## מה הדמו כולל

- **8 מצלמות חיות** (סימולציה) של גן אחד (גן דבורה) — תצוגת thumbnails שמתעדכנת כל 2 שניות
- **3 סוגי זיהוי**: אחיזה בזרועות, נפילה ממתקן, שימוש בטלפון מעל 20 שניות
- **Pipeline AI דו-שכבתי** — שכבה 1 (YOLO + Pose) ושכבה 2 (VLM) עם indicator חי
- **לוח התראות** עם מזהי `EVT-2026-NNNNN`, ביטחון, ושלב נוכחי
- **WhatsApp mock** — תצוגה של ההודעה שנשלחת למפקחת
- **Feedback loop** — כפתורי אישור / דחייה שמזינים את המודל
- **דשבורד עברי RTL** מלא

## ארכיטקטורה

```
┌─────────────────┐     ┌──────────────────────────────┐     ┌──────────────┐
│ Nx Witness mock │ ──> │ AI Server (Node.js + Express)│ ──> │ React Dashboard │
│ (SVG thumbnails)│     │  • simulator.mjs (timeline)  │     │ (Vite + TS)     │
└─────────────────┘     │  • Layer 1/2 mocks           │     └──────────────┘
                        │  • SSE stream                │             │
                        │  • WhatsApp mock             │     SSE updates
                        └──────────────────────────────┘
```

כל הסימולציות **דטרמיניסטיות** (mulberry32 PRNG עם seed לפי `cameraId + tickSec`) — ללא `Math.random()`. ריצה מחדש של השרת תפיק בדיוק את אותם פריימים ואירועים באותם זמנים.

## הפעלה

נדרש **Node.js 20+** (כולל `--watch`).

```bash
# מתוך התיקייה demo/
npm run install:all      # מתקין dependencies של root + server + client
npm run dev              # מפעיל את שניהם במקביל (SERVER על :4000, CLIENT על :5173)
```

פתחו דפדפן בכתובת **http://localhost:5173**.

> אם `npm run install:all` נכשל בגלל הרשאות / רשת — אפשר ידנית:
> ```
> npm install
> npm --prefix server install
> npm --prefix client install
> ```

### הפעלה נפרדת

```bash
npm run dev:server   # רק backend על port 4000
npm run dev:client   # רק frontend על port 5173 (proxies /api → :4000)
```

## וידאו אמיתי (אופציונלי)

הדמו תומך גם בהזרמת **קטעי MP4 אמיתיים** של אירועי הבטיחות במקום ה-SVG המסומן. השרת חולץ פריימים מראש ומגיש אותם לדשבורד דרך אותו endpoint (`/api/cameras/:id/thumbnail`) שיהיה ב-production מול Nx Witness — כך שהלקוח רואה וידאו אמיתי שזורם דרך אותו pipeline.

### איך מפעילים

1. הניחו עד 3 קבצי MP4 בתיקייה `server/videos/`. שמות מוסכמים (אורך מומלץ ≥20 שניות):
   - `arm-grab.mp4`  — אחיזה בזרועות
   - `fall.mp4`      — נפילה ממתקן
   - `phone-use.mp4` — שימוש בטלפון
2. הריצו חילוץ פריימים חד-פעמי:
   ```bash
   npm --prefix server run extract-frames
   ```
   הפלט נשמר ב-`server/frames/<typeId>/000.jpg, 001.jpg, ...` — פריים לכל 2 שניות.
3. הריצו `npm run dev` כרגיל. בכל פעם שמצלמה נכנסת לאירוע פעיל, ה-thumbnail מחליף לפריים אמיתי מהקליפ; אם אין פריימים זמינים, fallback ל-SVG כרגיל.

### מה שומר על תצוגת הזיהוי

ה-bounding box הצהוב/אדום וה-label ("אחיזה בזרועות"/"נפילה ממתקן"/"שימוש בטלפון") מצוירים ב-CSS overlay בצד הלקוח, מעל ה-`<img>` — כך הם עובדים גם על וידאו אמיתי וגם על ה-SVG. המיקום מקורב (אין לנו קואורדינטות זיהוי אמיתיות בלי YOLO חי).

### קבצי וידאו ב-Git

`server/videos/` ו-`server/frames/` ב-`.gitignore`. הקליפים מקומיים בלבד.

## ציר הזמן של הדמו

| זמן (שניות מהפעלת השרת) | מה קורה |
|---|---|
| 0     | שרת עולה, מצלמות מציגות פריימים רגילים |
| 12    | אירוע ראשון: **אחיזה בזרועות** ב-CAM03 (חדר משחקים) |
| 12+4  | שכבה 1 פולטת חשד (מסגרת צהובה) |
| 12+11 | שכבה 2 מאשרת (מסגרת אדומה + ביטחון 78%) |
| 12+14 | התראה ב-WhatsApp נשלחת |
| 48    | אירוע 2: **טלפון** ב-CAM04 |
| 95    | אירוע 3: **נפילה** ב-CAM02 |
| ...   | סך הכל 8 אירועים שמדגימים את כל 3 הסוגים |

## מבנה הקוד

```
demo/
├── package.json              # scripts לרוץ בכל הפרויקט
├── server/
│   ├── package.json
│   └── src/
│       ├── index.mjs         # Express + SSE + thumbnail endpoint
│       ├── simulator.mjs     # מנוע אירועים על פי לוח זמנים
│       ├── data.mjs          # מצלמות, סוגי אירועים, EVENT_SCHEDULE
│       ├── frames.mjs        # מחולל SVG (סצנת מצלמה + bounding box)
│       ├── store.mjs         # מאגר אירועים בזיכרון + SSE pub/sub
│       └── prng.mjs          # mulberry32 — PRNG דטרמיניסטי
└── client/
    ├── package.json
    ├── vite.config.ts        # proxy /api → :4000
    ├── index.html            # dir="rtl" lang="he"
    └── src/
        ├── App.tsx           # composition + SSE subscription
        ├── styles.css        # ערכת צבעים כהה, RTL
        ├── lib/
        │   ├── api.ts        # REST helpers
        │   └── types.ts      # SafetyEvent, Camera, וכו'
        └── components/
            ├── Header.tsx
            ├── CameraGrid.tsx     # רשת 8 מצלמות + thumbnails חיים
            ├── AlertsPanel.tsx    # זרם אירועים מימין
            └── AlertDetail.tsx    # מודאל מפורט + WhatsApp + feedback
```

## API endpoints

| Method | Path | תיאור |
|---|---|---|
| GET  | `/api/health`                       | uptime |
| GET  | `/api/kindergarten`                 | פרטי הגן |
| GET  | `/api/cameras`                      | רשימת מצלמות + status נוכחי |
| GET  | `/api/cameras/:id/thumbnail`        | SVG חי (מחליף את Nx Witness) |
| GET  | `/api/event-types`                  | 3 סוגי הזיהוי |
| GET  | `/api/events`                       | כל האירועים (newest first) |
| GET  | `/api/events/:id`                   | אירוע בודד |
| POST | `/api/events/:id/feedback`          | `{ decision: 'approved'\|'rejected', note? }` |
| GET  | `/api/whatsapp`                     | רשימת הודעות WhatsApp שנשלחו |
| GET  | `/api/stream`                       | SSE — `event:new`, `event:update`, `camera:status` |

## איך מתחברים ל-Nx Witness אמיתי (production)

הקוד היחיד שצריך להחליף הוא `GET /api/cameras/:id/thumbnail`:

```js
// במקום renderFrame(...) — proxy ל-Nx:
const url = `${NX_BASE}/ec2/cameraThumbnail?cameraId=${nxCameraId(req.params.id)}&time=latest`;
const r = await fetch(url, { headers: { Authorization: nxAuthHeader() } });
res.set('Content-Type', 'image/jpeg');
r.body.pipe(res);
```

כל שאר הצינור (simulator, store, SSE, dashboard, feedback) נשאר זהה. ה-`simulator.mjs` יוחלף ב-worker שמושך thumbnails כל 2-3 שניות, מריץ אותם דרך מודל YOLO + Pose מקומי, ופולט אירועים באותו פורמט שה-store מצפה לו.

## פרטיות

הדמו רץ 100% מקומית. אין קריאות חיצוניות. ב-production, וידאו לא עוזב את רשת הגן — שכבת ה-VLM רצה על שרת ה-AI המקומי (2× RTX 4090, ראו SPEC §8).
