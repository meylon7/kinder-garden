# Kindergarten AI Safety Monitoring — Demo Project

## Project Overview

This is a demo system for an AI-powered safety monitoring platform for kindergartens.
The customer is **דני אלבז** — a network of **40 kindergartens** with **320+ cameras**.

The system connects to an existing **Nx Witness** NVR installation and adds an AI layer on top —
no infrastructure changes required.

## Demo Scope (PoC)

- **1 kindergarten**, 8 cameras, 3 detection types
- Goal: prove the concept works on existing infrastructure within 2 weeks
- Simulated video frames (no live cameras in demo)
- Full alert flow: detection → dashboard → WhatsApp notification

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend Dashboard | React + TypeScript |
| Backend / Alert Engine | Node.js (or Python FastAPI) |
| Layer 1 Detection | YOLO + Pose Estimation |
| Layer 2 Analysis | VLM (Vision Language Model) |
| Video Source | Nx Witness HTTP Thumbnail API |
| Notifications | WhatsApp Business API |
| Frame polling | HTTP GET every 2–3 seconds |

## Architecture

```
Cameras → Nx Witness (existing) → AI Server (new)
                                      ├── Layer 1: YOLO + Pose
                                      ├── Layer 2: VLM context
                                      ├── Alert Engine
                                      └── React Dashboard + WhatsApp
```

## Key Domain Concepts

- **Layer 1**: Fast detection — person detection, body pose estimation (YOLO-based)
- **Layer 2**: Slow/smart analysis — VLM confirms context, raises confidence score
- **Confidence threshold**: Alert is sent only above a defined score (e.g. 70%)
- **Feedback loop**: Supervisor approves/rejects → model improves over time
- **Privacy**: All video stays on-premise. No cloud video upload ever.

## Monitored Event Categories

### Staff ↔ Child Events
- Arm grabbing, rough handling, leg pulling
- Sharing food utensils / wipes (hygiene)
- Phone use during supervision (>20 sec)
- Child tied to chair (>30 min)

### Child ↔ Child Events
- Falls from equipment
- Physical aggression, hitting, hair pulling
- Biting (low feasibility — requires high-res cameras)

## Alert Flow

1. Frame captured every 2–3 sec from Nx Witness
2. Layer 1 flags a suspicion (5–15 sec)
3. Layer 2 confirms (20–40 sec)
4. Alert sent via WhatsApp + shown in dashboard (< 1 min total)
5. Supervisor: approve ✓ / edit ✎ / reject ✗
6. Decision feeds back to improve the model

## Demo Deliverables

- [ ] Simulated camera feed (static images or short clips)
- [ ] Detection pipeline (Layer 1 + Layer 2 mock or real)
- [ ] Alert dashboard (React) with event list, video clip, confidence score
- [ ] WhatsApp notification mock or live (WhatsApp Business API)
- [ ] Feedback buttons (approve / reject) that log to DB

## Important Notes

- Do NOT use `Math.random()` — use seeded deterministic values for demo simulations
- Keep all video data local — no external API calls with video content
- The demo must run without Nx Witness; use a mock thumbnail endpoint
- Hebrew UI — the dashboard text and alerts are in Hebrew (RTL layout)
- Event IDs follow format: `EVT-YYYY-NNNNN` (e.g. `EVT-2026-04821`)

## Customer Context

| Field | Value |
|---|---|
| Customer | דני אלבז |
| Network | 40 גנים, 320+ מצלמות |
| Existing system | Nx Witness |
| Hardware budget | $5,000–$7,000 (2× RTX 4090) |
| PoC target | 1 גן, 8 מצלמות, 2–3 שבועות |
| Privacy requirement | וידאו לא עוזב הרשת |
