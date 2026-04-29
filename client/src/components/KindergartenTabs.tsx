import type { Kindergarten, SafetyEvent } from '../lib/types';

interface Props {
  kindergartens: Kindergarten[];
  activeId: string;
  events: SafetyEvent[];
  onSelect: (id: string) => void;
}

export function KindergartenTabs({ kindergartens, activeId, events, onSelect }: Props) {
  const openByKg = new Map<string, number>();
  for (const e of events) {
    if (e.stage === 'alerted' && !e.feedback) {
      // we'll mark the active kg; other kgs have no events in demo so no dot needed
    }
  }
  const activeKgHasAlerts = events.some(e => e.stage === 'alerted' && !e.feedback);

  return (
    <div className="kg-tabs">
      {kindergartens.map(kg => {
        const isActive = kg.id === activeId;
        const hasAlerts = isActive && activeKgHasAlerts;
        return (
          <button
            key={kg.id}
            className={`kg-tab${isActive ? ' active' : ''}`}
            onClick={() => onSelect(kg.id)}
          >
            {kg.name}
            {hasAlerts && <span className="kg-tab-alert-dot" />}
          </button>
        );
      })}
    </div>
  );
}
