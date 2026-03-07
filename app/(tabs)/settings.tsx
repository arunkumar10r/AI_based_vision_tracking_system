import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  ScrollView,
  StyleSheet,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { AppSettings, EmergencyContact, MonitoringMode } from '@/types/vigileye';
import {
  loadSettings,
  saveSettings,
  addEmergencyContact,
  removeEmergencyContact,
} from '@/utils/storage';

const INTERVALS = [5, 10, 20, 30, 60];

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
    </View>
  );
}

function SettingsRow({
  icon,
  iconColor,
  label,
  sublabel,
  children,
  onPress,
  isFirst,
  isLast,
}: {
  icon: string;
  iconColor: string;
  label: string;
  sublabel?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
}) {
  const content = (
    <View
      style={[
        styles.settingsRow,
        isFirst && styles.rowFirst,
        isLast && styles.rowLast,
        !isFirst && !isLast && styles.rowMiddle,
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${iconColor}20` }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sublabel && <Text style={styles.rowSublabel}>{sublabel}</Text>}
      </View>
      {children}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<AppSettings>({
    monitoringMode: 'general',
    powerSaverMode: false,
    analysisIntervalSeconds: 10,
    emergencyContacts: [],
  });
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const updateSettings = useCallback(async (updates: Partial<AppSettings>) => {
    const updated = { ...settings, ...updates };
    setSettings(updated);
    await saveSettings(updated);
  }, [settings]);

  const handleModeChange = (mode: MonitoringMode) => {
    updateSettings({ monitoringMode: mode });
  };

  const handleIntervalChange = (seconds: number) => {
    updateSettings({ analysisIntervalSeconds: seconds });
  };

  const handleAddContact = async () => {
    if (!newContactName.trim() || !newContactPhone.trim()) {
      Alert.alert('Missing Info', 'Please enter both name and phone number.');
      return;
    }
    setSaving(true);
    const contact: EmergencyContact = {
      id: `contact_${Date.now()}`,
      name: newContactName.trim(),
      phone: newContactPhone.trim(),
    };
    const updated = await addEmergencyContact(contact);
    setSettings(updated);
    setNewContactName('');
    setNewContactPhone('');
    setShowAddContact(false);
    setSaving(false);
  };

  const handleRemoveContact = (id: string) => {
    Alert.alert(
      'Remove Contact',
      'Remove this emergency contact?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const updated = await removeEmergencyContact(id);
            setSettings(updated);
          },
        },
      ]
    );
  };

  const effectiveInterval = settings.powerSaverMode ? 30 : settings.analysisIntervalSeconds;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>SETTINGS</Text>
        <View style={styles.systemStatus}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>SYSTEM ONLINE</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* AI Vision Modes */}
        <SectionHeader
          title="AI VISION MODE"
          subtitle="Select detection focus for Newell AI analysis"
        />
        <View style={styles.group}>
          <TouchableOpacity
            style={[styles.modeCard, settings.monitoringMode === 'general' && styles.modeCardActive]}
            onPress={() => handleModeChange('general')}
          >
            <View style={styles.modeCardContent}>
              <View style={[styles.modeIcon, settings.monitoringMode === 'general' && styles.modeIconActive]}>
                <Ionicons
                  name="eye"
                  size={22}
                  color={settings.monitoringMode === 'general' ? Colors.white : Colors.textSecondary}
                />
              </View>
              <View style={styles.modeInfo}>
                <Text style={[styles.modeName, settings.monitoringMode === 'general' && styles.modeNameActive]}>
                  General Surveillance
                </Text>
                <Text style={styles.modeDesc}>
                  Detect persons, vehicles & suspicious activity
                </Text>
              </View>
            </View>
            {settings.monitoringMode === 'general' && (
              <Ionicons name="checkmark-circle" size={20} color={Colors.electricBlue} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeCard, settings.monitoringMode === 'traffic' && styles.modeCardActive]}
            onPress={() => handleModeChange('traffic')}
          >
            <View style={styles.modeCardContent}>
              <View style={[styles.modeIcon, settings.monitoringMode === 'traffic' && styles.modeIconActive]}>
                <Ionicons
                  name="car"
                  size={22}
                  color={settings.monitoringMode === 'traffic' ? Colors.white : Colors.textSecondary}
                />
              </View>
              <View style={styles.modeInfo}>
                <Text style={[styles.modeName, settings.monitoringMode === 'traffic' && styles.modeNameActive]}>
                  Traffic Monitoring
                </Text>
                <Text style={styles.modeDesc}>
                  Analyze vehicles, pedestrians & road hazards
                </Text>
              </View>
            </View>
            {settings.monitoringMode === 'traffic' && (
              <Ionicons name="checkmark-circle" size={20} color={Colors.electricBlue} />
            )}
          </TouchableOpacity>
        </View>

        {/* Emergency Contacts */}
        <SectionHeader
          title="EMERGENCY CONTACTS"
          subtitle="Contacts notified during SOS incidents"
        />
        <View style={styles.group}>
          {settings.emergencyContacts.length === 0 ? (
            <View style={styles.noContactsRow}>
              <Ionicons name="people-outline" size={20} color={Colors.textTertiary} />
              <Text style={styles.noContactsText}>No emergency contacts added</Text>
            </View>
          ) : (
            settings.emergencyContacts.map((contact, idx) => (
              <View
                key={contact.id}
                style={[
                  styles.contactRow,
                  idx === 0 && styles.rowFirst,
                  idx === settings.emergencyContacts.length - 1 && styles.rowLastContact,
                ]}
              >
                <View style={[styles.rowIcon, { backgroundColor: `${Colors.neonMint}20` }]}>
                  <Ionicons name="person" size={18} color={Colors.neonMint} />
                </View>
                <View style={styles.rowContent}>
                  <Text style={styles.rowLabel}>{contact.name}</Text>
                  <Text style={styles.rowSublabel}>{contact.phone}</Text>
                </View>
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => handleRemoveContact(contact.id)}
                >
                  <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
                </TouchableOpacity>
              </View>
            ))
          )}

          <TouchableOpacity
            style={styles.addContactBtn}
            onPress={() => setShowAddContact(true)}
          >
            <Ionicons name="add-circle" size={18} color={Colors.electricBlue} />
            <Text style={styles.addContactText}>Add Emergency Contact</Text>
          </TouchableOpacity>
        </View>

        {/* Power & Data */}
        <SectionHeader
          title="POWER & PERFORMANCE"
          subtitle="Manage AI processing frequency"
        />
        <View style={styles.group}>
          <SettingsRow
            icon="battery-charging"
            iconColor={Colors.neonMint}
            label="Battery Saver Mode"
            sublabel="Reduces AI analysis to every 30 seconds"
            isFirst
            isLast={settings.powerSaverMode}
          >
            <Switch
              value={settings.powerSaverMode}
              onValueChange={(v) => updateSettings({ powerSaverMode: v })}
              trackColor={{ false: Colors.surfaceHighlight, true: Colors.neonMint }}
              thumbColor={Colors.white}
            />
          </SettingsRow>

          {!settings.powerSaverMode && (
            <View style={[styles.settingsRow, styles.rowLast]}>
              <View style={[styles.rowIcon, { backgroundColor: `${Colors.electricBlue}20` }]}>
                <Ionicons name="timer" size={18} color={Colors.electricBlue} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowLabel}>Analysis Interval</Text>
                <Text style={styles.rowSublabel}>
                  Current: every {effectiveInterval}s
                </Text>
              </View>
              <View style={styles.intervalPicker}>
                {INTERVALS.map((sec) => (
                  <TouchableOpacity
                    key={sec}
                    style={[
                      styles.intervalBtn,
                      settings.analysisIntervalSeconds === sec && styles.intervalBtnActive,
                    ]}
                    onPress={() => handleIntervalChange(sec)}
                  >
                    <Text
                      style={[
                        styles.intervalText,
                        settings.analysisIntervalSeconds === sec && styles.intervalTextActive,
                      ]}
                    >
                      {sec}s
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* System Status */}
        <SectionHeader title="SYSTEM STATUS" />
        <View style={styles.group}>
          <SettingsRow
            icon="logo-electron"
            iconColor={Colors.electricBlue}
            label="Newell AI Engine"
            sublabel="Vision analysis · Connected"
            isFirst
          >
            <View style={styles.statusBadge}>
              <View style={styles.statusBadgeDot} />
              <Text style={styles.statusBadgeText}>ONLINE</Text>
            </View>
          </SettingsRow>

          <SettingsRow
            icon="camera"
            iconColor={Colors.neonMint}
            label="Camera Module"
            sublabel="Real-time frame capture"
          >
            <View style={[styles.statusBadge, { backgroundColor: `${Colors.neonMint}15` }]}>
              <View style={[styles.statusBadgeDot, { backgroundColor: Colors.neonMint }]} />
              <Text style={[styles.statusBadgeText, { color: Colors.neonMint }]}>READY</Text>
            </View>
          </SettingsRow>

          <SettingsRow
            icon="location"
            iconColor={Colors.warning}
            label="GPS Location"
            sublabel="Precision event tagging"
            isLast
          >
            <View style={[styles.statusBadge, { backgroundColor: `${Colors.warning}15` }]}>
              <View style={[styles.statusBadgeDot, { backgroundColor: Colors.warning }]} />
              <Text style={[styles.statusBadgeText, { color: Colors.warning }]}>ACTIVE</Text>
            </View>
          </SettingsRow>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appInfoTitle}>VIGILEYE</Text>
          <Text style={styles.appInfoVersion}>Version 1.0.0 · Powered by Newell AI</Text>
          <Text style={styles.appInfoTagline}>Tactical AI Surveillance System</Text>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Add Contact Modal */}
      <Modal
        visible={showAddContact}
        transparent
        animationType="slide"
        statusBarTranslucent
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ADD EMERGENCY CONTACT</Text>
              <TouchableOpacity onPress={() => setShowAddContact(false)}>
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>NAME</Text>
              <TextInput
                style={styles.input}
                value={newContactName}
                onChangeText={setNewContactName}
                placeholder="Contact name"
                placeholderTextColor={Colors.textTertiary}
                autoCapitalize="words"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>PHONE NUMBER</Text>
              <TextInput
                style={styles.input}
                value={newContactPhone}
                onChangeText={setNewContactPhone}
                placeholder="+1 (555) 000-0000"
                placeholderTextColor={Colors.textTertiary}
                keyboardType="phone-pad"
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={handleAddContact}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>{saving ? 'SAVING...' : 'ADD CONTACT'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  systemStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: `${Colors.neonMint}15`,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: `${Colors.neonMint}30`,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.neonMint,
  },
  statusText: {
    color: Colors.neonMint,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  scrollContent: {
    paddingTop: 8,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  sectionSubtitle: {
    color: Colors.textTertiary,
    fontSize: 11,
    marginTop: 2,
  },
  group: {
    marginHorizontal: 16,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowFirst: {
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowLastContact: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowMiddle: {},
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowContent: {
    flex: 1,
  },
  rowLabel: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  rowSublabel: {
    color: Colors.textTertiary,
    fontSize: 11,
    marginTop: 1,
  },
  // Mode cards
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 12,
  },
  modeCardActive: {
    backgroundColor: `${Colors.electricBlue}10`,
  },
  modeCardContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconActive: {
    backgroundColor: Colors.electricBlue,
  },
  modeInfo: {
    flex: 1,
  },
  modeName: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  modeNameActive: {
    color: Colors.textPrimary,
  },
  modeDesc: {
    color: Colors.textTertiary,
    fontSize: 11,
    marginTop: 2,
  },
  // Contacts
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  noContactsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  noContactsText: {
    color: Colors.textTertiary,
    fontSize: 13,
  },
  removeBtn: {
    padding: 4,
  },
  addContactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  addContactText: {
    color: Colors.electricBlue,
    fontSize: 14,
    fontWeight: '600',
  },
  // Interval picker
  intervalPicker: {
    flexDirection: 'row',
    gap: 4,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    maxWidth: 180,
  },
  intervalBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  intervalBtnActive: {
    backgroundColor: Colors.electricBlue,
    borderColor: Colors.electricBlue,
  },
  intervalText: {
    color: Colors.textTertiary,
    fontSize: 11,
    fontWeight: '600',
  },
  intervalTextActive: {
    color: Colors.white,
  },
  // Status badge
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: `${Colors.electricBlue}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.electricBlue,
  },
  statusBadgeText: {
    color: Colors.electricBlue,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // App info
  appInfo: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 4,
  },
  appInfoTitle: {
    color: Colors.textTertiary,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 3,
  },
  appInfoVersion: {
    color: Colors.textTertiary,
    fontSize: 11,
  },
  appInfoTagline: {
    color: Colors.textTertiary,
    fontSize: 10,
    letterSpacing: 1,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: Colors.textPrimary,
    fontSize: 15,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  saveBtn: {
    backgroundColor: Colors.electricBlue,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
