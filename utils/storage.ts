import AsyncStorage from '@react-native-async-storage/async-storage';
import { DetectionEvent, AppSettings, EmergencyContact } from '@/types/vigileye';

const SETTINGS_KEY = '@vigileye_settings';
const EVENTS_KEY = '@vigileye_events';
const MAX_EVENTS = 100;

export const defaultSettings: AppSettings = {
  monitoringMode: 'general',
  powerSaverMode: false,
  analysisIntervalSeconds: 10,
  emergencyContacts: [],
};

export async function loadSettings(): Promise<AppSettings> {
  try {
    const data = await AsyncStorage.getItem(SETTINGS_KEY);
    if (data) return { ...defaultSettings, ...JSON.parse(data) };
    return defaultSettings;
  } catch {
    return defaultSettings;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save settings:', error);
  }
}

export async function loadEvents(): Promise<DetectionEvent[]> {
  try {
    const data = await AsyncStorage.getItem(EVENTS_KEY);
    if (data) return JSON.parse(data) as DetectionEvent[];
    return [];
  } catch {
    return [];
  }
}

export async function saveEvent(event: DetectionEvent): Promise<void> {
  try {
    const events = await loadEvents();
    const updated = [event, ...events].slice(0, MAX_EVENTS);
    await AsyncStorage.setItem(EVENTS_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error('Failed to save event:', error);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  try {
    const events = await loadEvents();
    const updated = events.filter((e) => e.id !== id);
    await AsyncStorage.setItem(EVENTS_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error('Failed to delete event:', error);
  }
}

export async function clearAllEvents(): Promise<void> {
  try {
    await AsyncStorage.removeItem(EVENTS_KEY);
  } catch (error) {
    console.error('Failed to clear events:', error);
  }
}

export async function addEmergencyContact(contact: EmergencyContact): Promise<AppSettings> {
  const settings = await loadSettings();
  const updated = {
    ...settings,
    emergencyContacts: [...settings.emergencyContacts, contact],
  };
  await saveSettings(updated);
  return updated;
}

export async function removeEmergencyContact(id: string): Promise<AppSettings> {
  const settings = await loadSettings();
  const updated = {
    ...settings,
    emergencyContacts: settings.emergencyContacts.filter((c) => c.id !== id),
  };
  await saveSettings(updated);
  return updated;
}
