import type { SafetyEvent } from '../lib/types';

interface Props {
  events: SafetyEvent[];
  onSelect: (id: string) => void;
}

const stageHebrew: Record<string, string> = {
  detected: 'חשד · שכבה 1',
  analyzing: 'מנותח · שכבה 2',
  confirmed: 'אושר · ממתין להתראה',
  alerted: 'התראה נשלחה',
};

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString('he-IL', { hour12: false });
}

export function AlertsPanel({ events, onSelect }: Props) {
  return (
    <section className="alerts-section">
      <h2>זרם אירועים · {events.length} סה"כ</h2>
      {events.length === 0 ? (
        <div className="empty-state">
          אין אירועים עדיין.<br />
          הסימולטור מתחיל את האירוע הראשון תוך כ-12 שניות מהפעלת השרת.
        </div>
      ) : (
        <div className="alerts-list">
          {events.map(evt => (
            <div
              key={evt.id}
              className={`alert-card stage-${evt.stage} ${evt.feedback ? `feedback-${evt.feedback}` : ''}`}
              onClick={() => onSelect(evt.id)}
            >
              <div className="alert-row">
                <span className="alert-id">{evt.id}</span>
                <span className="alert-time">{formatTime(evt.detectedAt)}</span>
              </div>
              <div className="alert-title">{evt.typeLabel}</div>
              <div className="alert-camera">{evt.cameraId} · {evt.cameraName}</div>
              <div>
                <span className={`alert-stage stage-badge-${evt.stage}`}>
                  {stageHebrew[evt.stage]}
                </span>
                <span className="confidence">{Math.round(evt.confidence * 100)}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
