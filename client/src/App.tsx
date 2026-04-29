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
  const [events, setEvents] = useState<SafetyEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  // Keep a ref to active cameras so SSE handler can filter without stale closure
  const activeCameraIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    activeCameraIds.current = new Set(cameras.map(c => c.id));
  }, [cameras]);

  // Initial fetch: kindergartens list
  useEffect(() => {
    fetchKindergartens().then(setKindergartens).catch(err => console.error('kg fetch failed', err));
  }, []);

  // Fetch cameras + events when active kindergarten changes
  useEffect(() => {
    Promise.all([fetchCameras(activeKgId), fetchEvents(activeKgId)])
      .then(([cams, evts]) => {
        setCameras(cams);
        setEvents(evts);
        setSelectedId(null);
      })
      .catch(err => console.error('kg data fetch failed', err));
  }, [activeKgId]);

  // SSE stream
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (msg) => {
      const data = JSON.parse(msg.data) as StreamMessage;
      if (data.kind === 'event:new') {
        if (!activeCameraIds.current.has(data.event.cameraId)) return;
        setEvents(prev => [data.event, ...prev.filter(e => e.id !== data.event.id)]);
      } else if (data.kind === 'event:update') {
        if (!activeCameraIds.current.has(data.event.cameraId)) return;
        setEvents(prev => prev.map(e => e.id === data.event.id ? data.event : e));
      } else if (data.kind === 'camera:status') {
        if (!activeCameraIds.current.has(data.cameraId)) return;
        setCameras(prev => prev.map(c =>
          c.id === data.cameraId ? { ...c, status: data.status } : c
        ));
      } else if (data.kind === 'reset') {
        setEvents([]);
        setSelectedId(null);
        setCameras(prev => prev.map(c => ({ ...c, status: { layer1Active: false, layer2Active: false } })));
      }
    };
    return () => es.close();
  }, []);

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
        events={events}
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
          onUpdate={(evt) => setEvents(prev => prev.map(e => e.id === evt.id ? evt : e))}
        />
      )}
    </>
  );
}
