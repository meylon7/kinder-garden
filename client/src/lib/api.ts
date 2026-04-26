import type { Camera, Kindergarten, SafetyEvent, WhatsAppMessage } from './types';

const base = '/api';

export async function fetchKindergarten(): Promise<Kindergarten> {
  return (await fetch(`${base}/kindergarten`)).json();
}

export async function fetchCameras(): Promise<Camera[]> {
  return (await fetch(`${base}/cameras`)).json();
}

export async function fetchEvents(): Promise<SafetyEvent[]> {
  return (await fetch(`${base}/events`)).json();
}

export async function fetchWhatsApps(): Promise<WhatsAppMessage[]> {
  return (await fetch(`${base}/whatsapp`)).json();
}

export async function sendFeedback(
  eventId: string,
  decision: 'approved' | 'rejected',
  note?: string
): Promise<SafetyEvent> {
  const res = await fetch(`${base}/events/${eventId}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, note }),
  });
  return res.json();
}

export function thumbnailUrl(cameraId: string, tickHint: number): string {
  return `${base}/cameras/${cameraId}/thumbnail?t=${tickHint}`;
}
