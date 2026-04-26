// Generates SVG "camera frames" for each scene. Deterministic — given the
// same camera + tick + activeEvent, the output is identical. This stands in
// for Nx Witness HTTP thumbnails in the demo.

import { mulberry32, hashSeed } from './prng.mjs';

const SCENE_FURNITURE = {
  dining: [
    { x: 80,  y: 220, w: 240, h: 90,  fill: '#92400E', label: 'שולחן' },
    { x: 380, y: 220, w: 200, h: 90,  fill: '#92400E', label: 'שולחן' },
  ],
  yard: [
    { x: 60,  y: 240, w: 120, h: 80,  fill: '#16A34A', label: 'בימבה' },
    { x: 420, y: 220, w: 160, h: 100, fill: '#0891B2', label: 'מתקן' },
  ],
  playroom: [
    { x: 100, y: 250, w: 180, h: 70,  fill: '#DB2777', label: 'שטיח' },
    { x: 380, y: 230, w: 180, h: 90,  fill: '#7C3AED', label: 'ארגז' },
  ],
  class: [
    { x: 80,  y: 230, w: 480, h: 30,  fill: '#15803D', label: 'לוח' },
    { x: 100, y: 290, w: 100, h: 50,  fill: '#A16207' },
    { x: 240, y: 290, w: 100, h: 50,  fill: '#A16207' },
    { x: 380, y: 290, w: 100, h: 50,  fill: '#A16207' },
  ],
  corridor: [
    { x: 0,   y: 270, w: 640, h: 8,   fill: '#6B7280' },
  ],
  reading: [
    { x: 80,  y: 240, w: 200, h: 80,  fill: '#C2410C', label: 'ספרייה' },
    { x: 380, y: 260, w: 160, h: 60,  fill: '#EA580C', label: 'כרית' },
  ],
  entrance: [
    { x: 270, y: 180, w: 100, h: 160, fill: '#0E7490', label: 'דלת' },
  ],
};

function person(x, y, color, action = 'idle') {
  // Stick figure. action affects pose to suggest activity.
  const armY1 = action === 'reach' ? y + 30 : y + 40;
  const armX1 = action === 'reach' ? x + 35 : x + 25;
  const armX2 = action === 'reach' ? x - 35 : x - 25;
  const tilt = action === 'fall' ? 35 : 0;
  return `
    <g transform="translate(${x},${y}) rotate(${tilt})">
      <circle cx="0" cy="0" r="10" fill="${color}" />
      <line x1="0" y1="10" x2="0" y2="50" stroke="${color}" stroke-width="4" />
      <line x1="0" y1="20" x2="${armX1 - x}" y2="${armY1 - y}" stroke="${color}" stroke-width="4" />
      <line x1="0" y1="20" x2="${armX2 - x}" y2="${armY1 - y}" stroke="${color}" stroke-width="4" />
      <line x1="0" y1="50" x2="-12" y2="80" stroke="${color}" stroke-width="4" />
      <line x1="0" y1="50" x2="12"  y2="80" stroke="${color}" stroke-width="4" />
    </g>
  `;
}

function phoneIcon(x, y) {
  return `
    <g transform="translate(${x},${y})">
      <rect x="-7" y="-12" width="14" height="22" rx="2" fill="#111827" stroke="#F59E0B" stroke-width="1.5" />
      <rect x="-5" y="-10" width="10" height="14" fill="#60A5FA" />
    </g>
  `;
}

function detectionBox(x, y, w, h, label, color = '#EF4444') {
  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${color}" stroke-width="3" stroke-dasharray="6 4" />
      <rect x="${x}" y="${y - 22}" width="${label.length * 9 + 16}" height="22" fill="${color}" />
      <text x="${x + 8}" y="${y - 6}" fill="white" font-family="sans-serif" font-size="13" font-weight="bold">${label}</text>
    </g>
  `;
}

function timestamp(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// activeEvent shape: { typeId, stage } | null
//   stage: 'detected' | 'analyzing' | 'confirmed' | 'alerted'
export function renderFrame({ camera, tickSec, activeEvent, now }) {
  const seed = hashSeed(`${camera.id}:${Math.floor(tickSec / 4)}`);
  const rng = mulberry32(seed);
  const furniture = SCENE_FURNITURE[camera.scene] || [];

  // Person positions wobble slightly per tick (deterministic).
  const wobble = (i) => Math.floor((rng() - 0.5) * 12);
  const adultX = 200 + wobble(0);
  const adultY = 150 + Math.floor(wobble(1) / 2);
  const childX = 320 + wobble(2);
  const childY = 170 + Math.floor(wobble(3) / 2);
  const child2X = 440 + wobble(4);
  const child2Y = 165 + Math.floor(wobble(5) / 2);

  let adultAction = 'idle';
  let childAction = 'idle';
  let overlay = '';
  let extras = '';

  if (activeEvent) {
    const t = activeEvent.typeId;
    if (t === 'ARM_GRAB') {
      adultAction = 'reach';
      const boxColor = activeEvent.stage === 'confirmed' || activeEvent.stage === 'alerted' ? '#DC2626' : '#F59E0B';
      overlay = detectionBox(adultX - 60, adultY - 20, 140, 110, 'אחיזה?', boxColor);
    } else if (t === 'FALL') {
      childAction = 'fall';
      const boxColor = activeEvent.stage === 'confirmed' || activeEvent.stage === 'alerted' ? '#DC2626' : '#F59E0B';
      overlay = detectionBox(childX - 50, childY - 10, 130, 110, 'נפילה?', boxColor);
    } else if (t === 'PHONE_USE') {
      extras += phoneIcon(adultX + 30, adultY + 30);
      const boxColor = activeEvent.stage === 'confirmed' || activeEvent.stage === 'alerted' ? '#DC2626' : '#F59E0B';
      overlay = detectionBox(adultX - 30, adultY - 25, 110, 100, 'טלפון?', boxColor);
    }
  }

  const furnitureSvg = furniture.map(f => `
    <rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="${f.fill}" opacity="0.7" />
    ${f.label ? `<text x="${f.x + f.w / 2}" y="${f.y + f.h / 2 + 5}" text-anchor="middle" fill="white" font-family="sans-serif" font-size="14">${f.label}</text>` : ''}
  `).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
    <rect width="640" height="400" fill="${camera.bg}" />
    <rect x="0" y="0" width="640" height="60" fill="#0F172A" opacity="0.85" />
    <text x="14" y="38" fill="#F1F5F9" font-family="monospace" font-size="18" font-weight="bold">${camera.id} · ${camera.name}</text>
    <circle cx="610" cy="30" r="7" fill="#EF4444">
      <animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" />
    </circle>
    <text x="595" y="35" text-anchor="end" fill="#F1F5F9" font-family="monospace" font-size="13">REC</text>
    ${furnitureSvg}
    ${person(adultX, adultY, '#1E40AF', adultAction)}
    ${person(childX, childY, '#BE185D', childAction)}
    ${person(child2X, child2Y, '#92400E', 'idle')}
    ${extras}
    ${overlay}
    <rect x="0" y="370" width="640" height="30" fill="#0F172A" opacity="0.85" />
    <text x="14" y="390" fill="#F1F5F9" font-family="monospace" font-size="14">${timestamp(now)}</text>
    <text x="626" y="390" text-anchor="end" fill="#F1F5F9" font-family="monospace" font-size="14">FPS 1 · 720p</text>
  </svg>`;
}
