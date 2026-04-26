import { useEffect, useMemo, useState } from 'react';
import { AlertDetail } from './components/AlertDetail';
import { AlertsPanel } from './components/AlertsPanel';
import { CameraGrid } from './components/CameraGrid';
import { Header } from './components/Header';
import { fetchCameras, fetchEvents, fetchKindergarten } from './lib/api';
import type { Camera, Kindergarten, SafetyEvent, StreamMessage } from './lib/types';

export default function App() {
  const [kindergarten, setKindergarten] = useState<Kindergarten | null>(null);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [events, setEvents] = useState<SafetyEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  // Initial fetch
  useEffect(() => {
    Promise.all([fetchKindergarten(), fetchCameras(), fetchEvents()])
      .then(([kg, cams, evts]) => {
        setKindergarten(kg);
        setCameras(cams);
        setEvents(evts);
      })
      .catch(err => console.error('initial fetch failed', err));
  }, []);

  // SSE stream
  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (msg) => {
      const data = JSON.parse(msg.data) as StreamMessage;
      if (data.kind === 'event:new') {
        setEvents(prev => [data.event, ...prev.filter(e => e.id !== data.event.id)]);
      } else if (data.kind === 'event:update') {
        setEvents(prev => prev.map(e => e.id === data.event.id ? data.event : e));
      } else if (data.kind === 'camera:status') {
        setCameras(prev => prev.map(c =>
          c.id === data.cameraId ? { ...c, status: data.status } : c
        ));
      }
    };
    return () => es.close();
  }, []);

  const selectedEvent = useMemo(
    () => (selectedId ? events.find(e => e.id === selectedId) || null : null),
    [selectedId, events]
  );

  function handleCameraClick(cameraId: string) {
    const evt = events.find(e => e.cameraId === cameraId && (!e.feedback || e.stage !== 'alerted'))
            || events.find(e => e.cameraId === cameraId);
    if (evt) setSelectedId(evt.id);
  }

  return (
    <>
      <Header
        kindergarten={kindergarten}
        cameras={cameras}
        events={events}
        connected={connected}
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
