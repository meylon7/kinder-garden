import type { Camera, Kindergarten, SafetyEvent, WhatsAppMessage } from './types';

const base = '/api';

export async function fetchKindergartens(): Promise<Kindergarten[]> {
  return (await fetch(`${base}/kindergartens`)).json();
}

export async function fetchKindergarten(): Promise<Kindergarten> {
  return (await fetch(`${base}/kindergarten`)).json();
}

export async function fetchCameras(kg?: string): Promise<Camera[]> {
  const url = kg ? `${base}/cameras?kg=${kg}` : `${base}/cameras`;
  return (await fetch(url)).json();
}

export async function fetchEvents(kg?: string): Promise<SafetyEvent[]> {
  const url = kg ? `${base}/events?kg=${kg}` : `${base}/events`;
  return (await fetch(url)).json();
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

export async function resetSystem(): Promise<{ ok: boolean }> {
  return (await fetch(`${base}/reset`, { method: 'POST' })).json();
}

export function thumbnailUrl(cameraId: string, tickHint: number): string {
  return `${base}/cameras/${cameraId}/thumbnail?t=${tickHint}`;
}
