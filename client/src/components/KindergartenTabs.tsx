import { useMemo } from 'react';
import type { Kindergarten, SafetyEvent } from '../lib/types';

interface Props {
  kindergartens: Kindergarten[];
  activeId: string;
  events: SafetyEvent[]; // all events across all KGs
  onSelect: (id: string) => void;
}

// A KG is "alerting" if it has at least one event that the supervisor still
// needs to look at — i.e. not yet given feedback AND not still cooking in
// the AI pipeline (detected / analyzing). Once feedback is given the dot
// goes away even if the event is still on screen.
function isOpenAlert(e: SafetyEvent): boolean {
  if (e.feedback) return false;
  return e.stage === 'confirmed' || e.stage === 'alerted';
}

export function KindergartenTabs({ kindergartens, activeId, events, onSelect }: Props) {
  const openByKg = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of events) {
      if (isOpenAlert(e)) m.set(e.kindergartenId, (m.get(e.kindergartenId) || 0) + 1);
    }
    return m;
  }, [events]);

  return (
    <div className="kg-tabs">
      {kindergartens.map(kg => {
        const isActive = kg.id === activeId;
        const openCount = openByKg.get(kg.id) || 0;
        return (
          <button
            key={kg.id}
            className={`kg-tab${isActive ? ' active' : ''}${openCount > 0 ? ' has-alerts' : ''}`}
            onClick={() => onSelect(kg.id)}
          >
            {kg.name}
            {openCount > 0 && <span className="kg-tab-alert-dot" aria-label={`${openCount} פתוחים`} />}
          </button>
        );
      })}
    </div>
  );
}
