export type DetectionType = 'person' | 'vehicle' | 'suspicious' | 'clear';
export type MonitoringMode = 'general' | 'traffic';

export interface BoundingBoxPosition {
  x: number; // 0-1 fraction of screen width
  y: number; // 0-1 fraction of screen height
  w: number; // 0-1 fraction
  h: number; // 0-1 fraction
}

export interface DetectedObject {
  id: string;
  label: string;
  type: DetectionType;
  confidence: number;
  position: BoundingBoxPosition;
}

export interface DetectionEvent {
  id: string;
  timestamp: number;
  type: DetectionType;
  label: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  snapshotUri: string | null;
  objects: DetectedObject[];
  isSuspicious: boolean;
  mode: MonitoringMode;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
}

export interface AppSettings {
  monitoringMode: MonitoringMode;
  powerSaverMode: boolean;
  analysisIntervalSeconds: number;
  emergencyContacts: EmergencyContact[];
}
