import { useEffect, useState } from 'react';
import { thumbnailUrl } from '../lib/api';
import type { Camera, SafetyEvent } from '../lib/types';

interface Props {
  cameras: Camera[];
  events: SafetyEvent[];
  onCameraClick: (cameraId: string) => void;
}

export function CameraGrid({ cameras, events, onCameraClick }: Props) {
  // Refresh thumbnails every 2 seconds — matches spec §4 polling cadence.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 2000);
    return () => clearInterval(id);
  }, []);

  // Find the latest non-handled event per camera so the card reflects current state.
  const latestByCamera = new Map<string, SafetyEvent>();
  for (const e of events) {
    if (e.stage === 'alerted' && e.feedback) continue;
    if (!latestByCamera.has(e.cameraId)) latestByCamera.set(e.cameraId, e);
  }

  const online = cameras.filter(c => !c.offline);
  const offline = cameras.filter(c => c.offline);

  return (
    <section className="camera-section">
      <h2>
        מצלמות · {online.length} פעילות
        {offline.length > 0 && <span className="offline-count"> · {offline.length} כבויות</span>}
      </h2>
      <div className="camera-grid">
        {online.map(cam => {
          const evt = latestByCamera.get(cam.id);
          const cls = evt
            ? evt.stage === 'alerted'
              ? 'alerting'
              : evt.stage === 'analyzing' || evt.stage === 'detected'
              ? 'analyzing'
              : ''
            : '';
          const l1 = cam.status?.layer1Active || evt?.stage === 'detected';
          const l2 = cam.status?.layer2Active || evt?.stage === 'analyzing';
          const alerting = evt?.stage === 'alerted';
          return (
            <div
              key={cam.id}
              className={`camera-card ${cls}`}
              onClick={() => onCameraClick(cam.id)}
              title={cam.name}
            >
              <div className="camera-thumb-wrap">
                <img
                  className="camera-thumb"
                  src={thumbnailUrl(cam.id, tick)}
                  alt={cam.name}
                />
                {evt && (
                  <div
                    className={`detection-overlay stage-${evt.stage}`}
                    data-type={evt.typeId}
                  >
                    <span className="detection-label">{evt.typeLabel}</span>
                  </div>
                )}
              </div>
              <div className="camera-meta">
                <span>{cam.id} · {cam.name}</span>
                <span className="pipeline" title="מצב AI: L1 / L2 / Alert">
                  <span className={`pipeline-dot ${l1 ? 'l1' : ''}`}></span>
                  <span className={`pipeline-dot ${l2 ? 'l2' : ''}`}></span>
                  <span className={`pipeline-dot ${alerting ? 'alert' : ''}`}></span>
                </span>
              </div>
            </div>
          );
        })}
        {offline.map(cam => (
          <div
            key={cam.id}
            className="camera-card offline"
            title={`${cam.name} — מנותקת`}
          >
            <div className="camera-thumb camera-offline-overlay">
              <span>📷</span>
              <span>מנותקת</span>
            </div>
            <div className="camera-meta">
              <span>{cam.id} · {cam.name}</span>
              <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>אין חיבור</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
