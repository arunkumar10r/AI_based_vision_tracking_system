import { DetectedObject, DetectionType, DetectionEvent, MonitoringMode, BoundingBoxPosition } from '@/types/vigileye';

export const SURVEILLANCE_PROMPT = `You are a security AI system. Analyze this camera image carefully.
Identify and list ALL of the following if present:
1. PEOPLE: Any persons, individuals, or humans visible and their behavior (normal/suspicious/threatening)
2. VEHICLES: Any cars, trucks, motorcycles, vans, or other vehicles
3. SUSPICIOUS: Any suspicious, unusual, threatening, or dangerous activity, unauthorized access, weapons, or confrontations
4. ASSESSMENT: Overall scene safety (SAFE / CAUTION / ALERT)

Be concise. If nothing notable is detected, state "Area appears clear."`;

export const TRAFFIC_PROMPT = `You are a traffic monitoring AI. Analyze this camera image carefully.
Identify and list ALL of the following:
1. VEHICLES: Count and types (car, truck, motorcycle, bus, van) visible
2. PEDESTRIANS: Any people in or near the road
3. HAZARDS: Traffic violations, accidents, road blockages, or dangerous conditions
4. CONGESTION: Traffic flow (clear/moderate/heavy)

Be concise. Report any hazards immediately with ALERT prefix.`;

const PERSON_KEYWORDS = [
  'person', 'people', 'individual', 'human', 'man', 'woman',
  'child', 'pedestrian', 'subject', 'figure', 'someone', 'anybody',
  '1 person', '2 person', 'persons', 'humans',
];

const VEHICLE_KEYWORDS = [
  'vehicle', 'car', 'automobile', 'truck', 'motorcycle',
  'bike', 'bicycle', 'bus', 'van', 'suv', 'sedan', 'pickup',
];

const SUSPICIOUS_KEYWORDS = [
  'suspicious', 'unusual behavior', 'threatening', 'threat',
  'weapon', 'armed', 'fight', 'aggressive', 'trespassing',
  'unauthorized', 'lurking', 'breaking', 'forced entry',
  'violent', 'criminal', 'hostile', 'confrontation', 'danger',
  'assessment: alert', 'alert:', 'hazard', 'accident',
];

const PERSON_POSITIONS: BoundingBoxPosition[] = [
  { x: 0.05, y: 0.12, w: 0.28, h: 0.52 },
  { x: 0.62, y: 0.15, w: 0.32, h: 0.5 },
  { x: 0.32, y: 0.18, w: 0.28, h: 0.48 },
];

const VEHICLE_POSITIONS: BoundingBoxPosition[] = [
  { x: 0.05, y: 0.38, w: 0.52, h: 0.32 },
  { x: 0.45, y: 0.42, w: 0.5, h: 0.28 },
  { x: 0.15, y: 0.5, w: 0.65, h: 0.25 },
];

const SUSPICIOUS_POSITIONS: BoundingBoxPosition[] = [
  { x: 0.08, y: 0.08, w: 0.84, h: 0.62 },
  { x: 0.05, y: 0.12, w: 0.5, h: 0.58 },
];

export interface ParsedDetection {
  objects: DetectedObject[];
  isSuspicious: boolean;
  primaryLabel: string;
  primaryType: DetectionType;
  rawAnalysis: string;
}

let personZoneIndex = 0;
let vehicleZoneIndex = 0;
let suspiciousZoneIndex = 0;

export function parseAIAnalysis(text: string, mode: MonitoringMode): ParsedDetection {
  const lower = text.toLowerCase();
  const objects: DetectedObject[] = [];
  let isSuspicious = false;

  // Detect persons
  const hasPersons = PERSON_KEYWORDS.some((k) => lower.includes(k));
  if (hasPersons) {
    const position = PERSON_POSITIONS[personZoneIndex % PERSON_POSITIONS.length];
    personZoneIndex++;
    objects.push({
      id: `p_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      label: mode === 'traffic' ? 'Pedestrian' : 'Person Detected',
      type: 'person',
      confidence: 0.87,
      position,
    });
  }

  // Detect vehicles
  const hasVehicles = VEHICLE_KEYWORDS.some((k) => lower.includes(k));
  if (hasVehicles) {
    const position = VEHICLE_POSITIONS[vehicleZoneIndex % VEHICLE_POSITIONS.length];
    vehicleZoneIndex++;
    objects.push({
      id: `v_${Date.now() + 1}_${Math.random().toString(36).substr(2, 5)}`,
      label: mode === 'traffic' ? 'Vehicle Detected' : 'Vehicle',
      type: 'vehicle',
      confidence: 0.92,
      position,
    });
  }

  // Detect suspicious activity
  const hasSuspicious = SUSPICIOUS_KEYWORDS.some((k) => lower.includes(k));
  if (hasSuspicious) {
    isSuspicious = true;
    const position = SUSPICIOUS_POSITIONS[suspiciousZoneIndex % SUSPICIOUS_POSITIONS.length];
    suspiciousZoneIndex++;
    objects.push({
      id: `s_${Date.now() + 2}_${Math.random().toString(36).substr(2, 5)}`,
      label: '⚠ Suspicious Activity',
      type: 'suspicious',
      confidence: 0.78,
      position,
    });
  }

  const primaryObject = isSuspicious
    ? objects.find((o) => o.type === 'suspicious')
    : objects[0];

  return {
    objects,
    isSuspicious,
    primaryLabel: primaryObject?.label ?? 'Area Clear',
    primaryType: primaryObject?.type ?? 'clear',
    rawAnalysis: text,
  };
}

export function createDetectionEvent(
  parsed: ParsedDetection,
  location: { latitude: number; longitude: number } | null,
  mode: MonitoringMode = 'general'
): DetectionEvent {
  return {
    id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    type: parsed.primaryType,
    label: parsed.primaryLabel,
    description: parsed.rawAnalysis.substring(0, 300),
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
    snapshotUri: null,
    objects: parsed.objects,
    isSuspicious: parsed.isSuspicious,
    mode,
  };
}

export function formatCoordinates(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'Location unavailable';
  return `${lat.toFixed(4)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(4)}°${lng >= 0 ? 'E' : 'W'}`;
}

export function getDetectionColor(type: DetectionType): string {
  switch (type) {
    case 'suspicious': return '#FF3B30';
    case 'person': return '#4CD964';
    case 'vehicle': return '#007AFF';
    default: return '#8E8E93';
  }
}

export function getDetectionIcon(type: DetectionType): string {
  switch (type) {
    case 'suspicious': return 'warning';
    case 'person': return 'person';
    case 'vehicle': return 'car';
    default: return 'shield-checkmark';
  }
}
