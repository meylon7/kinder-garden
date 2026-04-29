import type { Camera, Kindergarten, SafetyEvent } from '../lib/types';

interface Props {
  kindergarten: Kindergarten | null;
  cameras: Camera[];
  events: SafetyEvent[];
  connected: boolean;
  onReset: () => void;
}

export function Header({ kindergarten, cameras, events, connected, onReset }: Props) {
  const openAlerts = events.filter(e => e.stage === 'alerted' && !e.feedback).length;
  const inProgress = events.filter(e => e.stage === 'detected' || e.stage === 'analyzing').length;
  const handled = events.filter(e => e.feedback).length;

  return (
    <header className="app-header">
      <div className="app-title">
        <div className="logo">AI</div>
        <div>
          <h1>ניטור בטיחות AI · {kindergarten?.name || '...'}</h1>
          <div className="sub">
            רשת גני אלבז · {cameras.length} מצלמות פעילות ·
            <span className="connection-pill" style={{ marginInlineStart: 8 }}>
              <span className={`dot ${connected ? '' : 'disconnected'}`}></span>
              {connected ? 'מחובר' : 'מנותק'}
            </span>
          </div>
        </div>
      </div>
      <div className="header-actions">
        <button className="reset-btn" onClick={onReset} title="איפוס מערכת">
          ↺ איפוס מצגת
        </button>
      </div>
      <div className="app-stats">
        <div className="stat alert">
          <div className="value">{openAlerts}</div>
          <div className="label">התראות פתוחות</div>
        </div>
        <div className="stat warn">
          <div className="value">{inProgress}</div>
          <div className="label">בעיבוד AI</div>
        </div>
        <div className="stat ok">
          <div className="value">{handled}</div>
          <div className="label">טופלו</div>
        </div>
      </div>
    </header>
  );
}
