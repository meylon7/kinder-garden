import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertDetail } from './components/AlertDetail';
import { AlertsPanel } from './components/AlertsPanel';
import { CameraGrid } from './components/CameraGrid';
import { Header } from './components/Header';
import { KindergartenTabs } from './components/KindergartenTabs';
import { fetchCameras, fetchEvents, fetchKindergartens, resetSystem } from './lib/api';
import type { Camera, Kindergarten, SafetyEvent, StreamMessage } from './lib/types';

const DEFAULT_KG = '042';

export default function App() {
  const [kindergartens, setKindergartens] = useState<Kindergarten[]>([]);
  const [activeKgId, setActiveKgId] = useState<string>(DEFAULT_KG);
  const [cameras, setCameras] = useState<Camera[]>([]);
  // allEvents holds every event from every KG — used by the tab badges so the
  // supervisor sees an alert dot on a KG they aren't currently viewing.
  // The CameraGrid / AlertsPanel still see the active-KG slice.
  const [allEvents, setAllEvents] = useState<SafetyEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  // Keep a ref to active cameras so SSE camera-status updates can filter
  // without stale closure (cameras shown depend on the active KG).
  const activeCameraIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    activeCameraIds.current = new Set(cameras.map(c => c.id));
  }, [cameras]);

  // Initial fetch: kindergartens list + ALL events (so the tab dots can light
  // up immediately if the server has events queued for any KG).
  useEffect(() => {
    fetchKindergartens().then(setKindergartens).catch(err => console.error('kg fetch failed', err));
    fetchEvents().then(setAllEvents).catch(err => console.error('events fetch failed', err));
  }, []);

  // When the user switches KG tabs we re-fetch cameras for that KG. Events are
  // already global in allEvents so we don't refetch them.
  useEffect(() => {
    fetchCameras(activeKgId)
      .then(cams => { setCameras(cams); setSelectedId(null); })
      .catch(err => console.error('cameras fetch failed', err));
  }, [activeKgId]);

  // SSE stream — keep ALL events; only filter camera-status updates by the
  // currently displayed cameras (irrelevant statuses would be wasted state).
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (msg) => {
      const data = JSON.parse(msg.data) as StreamMessage;
      if (data.kind === 'event:new') {
        setAllEvents(prev => [data.event, ...prev.filter(e => e.id !== data.event.id)]);
      } else if (data.kind === 'event:update') {
        setAllEvents(prev => prev.map(e => e.id === data.event.id ? data.event : e));
      } else if (data.kind === 'camera:status') {
        if (!activeCameraIds.current.has(data.cameraId)) return;
        setCameras(prev => prev.map(c =>
          c.id === data.cameraId ? { ...c, status: data.status } : c
        ));
      } else if (data.kind === 'reset') {
        setAllEvents([]);
        setSelectedId(null);
        setCameras(prev => prev.map(c => ({ ...c, status: { layer1Active: false, layer2Active: false } })));
      }
    };
    return () => es.close();
  }, []);

  // Events visible in the camera grid / alerts panel: only those belonging to
  // the active KG (so the dashboard still feels like a single-KG view).
  const events = useMemo(
    () => allEvents.filter(e => e.kindergartenId === activeKgId),
    [allEvents, activeKgId]
  );

  const activeKindergarten = useMemo(
    () => kindergartens.find(k => k.id === activeKgId) || null,
    [kindergartens, activeKgId]
  );

  const selectedEvent = useMemo(
    () => (selectedId ? events.find(e => e.id === selectedId) || null : null),
    [selectedId, events]
  );

  function handleCameraClick(cameraId: string) {
    const evt = events.find(e => e.cameraId === cameraId && (!e.feedback || e.stage !== 'alerted'))
            || events.find(e => e.cameraId === cameraId);
    if (evt) setSelectedId(evt.id);
  }

  async function handleReset() {
    if (!window.confirm('לאפס את המערכת? כל האירועים ימחקו והסימולציה תתחיל מחדש.')) return;
    await resetSystem();
  }

  return (
    <>
      <Header
        kindergarten={activeKindergarten}
        cameras={cameras}
        events={events}
        connected={connected}
        onReset={handleReset}
      />
      <KindergartenTabs
        kindergartens={kindergartens}
        activeId={activeKgId}
        events={allEvents}
        onSelect={setActiveKgId}
      />
      <div className="app-layout">
        <CameraGrid
          cameras={cameras}
          events={events}
          onCameraClick={handleCameraClick}
        />
        <AlertsPanel events={events} onSelect={setSelectedId} />
      </div>
      {selectedEvent && (
        <AlertDetail
          event={selectedEvent}
          onClose={() => setSelectedId(null)}
          onUpdate={(evt) => setAllEvents(prev => prev.map(e => e.id === evt.id ? evt : e))}
        />
      )}
    </>
  );
}
