import { useEffect, useState } from 'react';
import { sendFeedback, thumbnailUrl } from '../lib/api';
import type { SafetyEvent } from '../lib/types';

interface Props {
  event: SafetyEvent;
  onClose: () => void;
  onUpdate: (evt: SafetyEvent) => void;
}

function fmt(ts: number | null) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString('he-IL', { hour12: false });
}

export function AlertDetail({ event, onClose, onUpdate }: Props) {
  const [tick, setTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 2000);
    return () => clearInterval(id);
  }, []);

  // ESC to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleFeedback(decision: 'approved' | 'rejected') {
    setSubmitting(true);
    try {
      const updated = await sendFeedback(event.id, decision, note || undefined);
      onUpdate(updated);
    } finally {
      setSubmitting(false);
    }
  }

  const steps = [
    {
      key: 'l1',
      done: true,
      title: `שכבה 1 — זיהוי מהיר (${Math.round(event.layer1Confidence * 100)}%)`,
      sub: `${event.layer1Method} · ${fmt(event.layer1At)}`,
    },
    {
      key: 'l2',
      done: !!event.layer2At,
      active: event.stage === 'analyzing',
      title: `שכבה 2 — אישור הקשר (${event.layer2At ? Math.round(event.confidence * 100) + '%' : 'בעיבוד...'})`,
      sub: event.layer2Reasoning || event.layer2Method,
    },
    {
      key: 'alert',
      done: event.stage === 'alerted',
      active: event.stage === 'confirmed',
      title: 'התראה נשלחה',
      sub: event.alertedAt ? `WhatsApp ✓ · ${fmt(event.alertedAt)}` : 'ממתין לסיום שכבה 2',
    },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{event.typeLabel}</h2>
            <div style={{ color: 'var(--text-dim)', fontSize: 13, marginTop: 4 }}>
              {event.id} · {event.cameraId} · {event.cameraName}
            </div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="סגור">×</button>
        </div>

        <div className="modal-grid">
          <div>
            <div className="modal-thumb-wrap">
              <img src={thumbnailUrl(event.cameraId, tick)} alt={event.cameraName} />
              {!event.feedback && (
                <div
                  className={`detection-overlay stage-${event.stage}`}
                  data-type={event.typeId}
                >
                  <span className="detection-label">{event.typeLabel}</span>
                </div>
              )}
            </div>
            <div className="pipeline-trace">
              <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 6 }}>
                ציר זמן · pipeline
              </div>
              {steps.map(s => (
                <div className="pipeline-step" key={s.key}>
                  <div className={`icon ${s.done ? 'done' : s.active ? 'active' : 'pending'}`}>
                    {s.done ? '✓' : s.active ? '…' : '·'}
                  </div>
                  <div className="body">
                    <div className="title">{s.title}</div>
                    <div className="sub">{s.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="detail-row">
              <div className="detail-label">ביטחון נוכחי</div>
              <div className="detail-value" style={{ fontSize: 28, fontWeight: 700 }}>
                {Math.round(event.confidence * 100)}%
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">חומרה</div>
              <div className="detail-value">
                {event.severity === 'high' ? 'גבוהה' : event.severity === 'medium' ? 'בינונית' : 'נמוכה'}
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">זוהה ב</div>
              <div className="detail-value">{fmt(event.detectedAt)}</div>
            </div>

            {event.whatsAppSent && event.whatsAppBody && (
              <div className="whatsapp-card">
                <div className="whatsapp-bubble">{event.whatsAppBody}</div>
              </div>
            )}

            {event.feedback ? (
              <div className={`feedback-saved ${event.feedback}`}>
                {event.feedback === 'approved'
                  ? '✓ אושר ע"י המפקחת — האירוע נרשם בלוג ובלולאת השיפור.'
                  : '✗ נדחה — המודל ילמד שזיהוי דומה הוא False Positive.'}
                {event.feedbackNote && (
                  <div style={{ marginTop: 6, fontStyle: 'italic', opacity: 0.9 }}>
                    "{event.feedbackNote}"
                  </div>
                )}
                <div style={{ fontSize: 11, marginTop: 4, opacity: 0.8 }}>
                  זמן החלטה: {fmt(event.feedbackAt)}
                </div>
              </div>
            ) : (
              <>
                {event.stage === 'alerted' && (
                  <textarea
                    className="feedback-note"
                    placeholder="הערה (אופציונלי) — תיאור, הקשר, או הנחיה לצוות..."
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    disabled={submitting}
                    rows={3}
                  />
                )}
                <div className="feedback-bar">
                  <button
                    className="approve"
                    disabled={submitting || event.stage !== 'alerted'}
                    onClick={() => handleFeedback('approved')}
                    title={event.stage !== 'alerted' ? 'ממתין להשלמת ניתוח AI' : ''}
                  >
                    ✓ אישור
                  </button>
                  <button
                    className="reject"
                    disabled={submitting || event.stage !== 'alerted'}
                    onClick={() => handleFeedback('rejected')}
                  >
                    ✗ דחייה
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
