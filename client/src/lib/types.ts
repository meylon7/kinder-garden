export type EventStage = 'detected' | 'analyzing' | 'confirmed' | 'alerted';

export type Severity = 'high' | 'medium' | 'low';

export type Feedback = 'approved' | 'rejected' | null;

export interface SafetyEvent {
  id: string;
  cameraId: string;
  cameraName: string;
  kindergartenId: string;
  typeId: string;
  typeLabel: string;
  severity: Severity;
  stage: EventStage;
  detectedAt: number;
  layer1At: number;
  layer2At: number | null;
  alertedAt: number | null;
  confidence: number;
  layer1Confidence: number;
  layer1Method: string;
  layer2Method: string;
  layer2Reasoning: string | null;
  feedback: Feedback;
  feedbackAt: number | null;
  feedbackNote: string | null;
  whatsAppSent: boolean;
  whatsAppBody?: string;
}

export interface CameraStatus {
  layer1Active?: boolean;
  layer2Active?: boolean;
}

export interface Camera {
  id: string;
  name: string;
  scene: string;
  bg: string;
  offline?: boolean;
  kindergartenId?: string;
  status?: CameraStatus;
}

export interface Kindergarten {
  id: string;
  name: string;
}

export interface WhatsAppMessage {
  id: string;
  eventId: string;
  to: string;
  sentAt: number;
  body: string;
}

export type StreamMessage =
  | { kind: 'hello'; startedAt: number }
  | { kind: 'event:new'; event: SafetyEvent }
  | { kind: 'event:update'; event: SafetyEvent }
  | { kind: 'camera:status'; cameraId: string; status: CameraStatus }
  | { kind: 'reset' };
