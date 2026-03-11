import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useImageAnalysis } from '@fastshot/ai';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { DetectedObject, MonitoringMode, DetectionEvent, AppSettings } from '@/types/vigileye';
import {
  parseAIAnalysis,
  createDetectionEvent,
  SURVEILLANCE_PROMPT,
  TRAFFIC_PROMPT,
  getDetectionColor,
} from '@/utils/detectionParser';
import { loadSettings, saveEvent, loadEvents } from '@/utils/storage';
import { AlertOverlay } from '@/components/vigileye/AlertOverlay';
import { ActivityTray } from '@/components/vigileye/ActivityTray';
import { SOSModal } from '@/components/vigileye/SOSModal';
import { ScanLine } from '@/components/vigileye/ScanLine';

const { width: SW, height: SH } = Dimensions.get('window');

// ─── Pulsing status dot ─────────────────────────────────────────────────────
function PulsingDot({ color }: { color: string }) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(withTiming(1.4, { duration: 700 }), withTiming(1, { duration: 700 })),
      -1,
      false
    );
    opacity.value = withRepeat(
      withSequence(withTiming(0.3, { duration: 700 }), withTiming(1, { duration: 700 })),
      -1,
      false
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.statusDot, { backgroundColor: color }, dotStyle]} />
  );
}

// ─── Corner brackets ─────────────────────────────────────────────────────────
function CornerBrackets({ color }: { color: string }) {
  const cs = 28;
  const ct = 2.5;
  const cProps = { borderColor: color };
  return (
    <>
      <View style={[styles.cornerBase, styles.cornerTL, { width: cs, height: cs, borderTopWidth: ct, borderLeftWidth: ct, ...cProps }]} />
      <View style={[styles.cornerBase, styles.cornerTR, { width: cs, height: cs, borderTopWidth: ct, borderRightWidth: ct, ...cProps }]} />
      <View style={[styles.cornerBase, styles.cornerBL, { width: cs, height: cs, borderBottomWidth: ct, borderLeftWidth: ct, ...cProps }]} />
      <View style={[styles.cornerBase, styles.cornerBR, { width: cs, height: cs, borderBottomWidth: ct, borderRightWidth: ct, ...cProps }]} />
    </>
  );
}

// ─── Detection bounding box ───────────────────────────────────────────────────
function DetectionBox({ detection }: { detection: DetectedObject }) {
  const opacity = useSharedValue(0);
  const bw = useSharedValue(2);
  const color = getDetectionColor(detection.type);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 400 });
    bw.value = withRepeat(
      withSequence(withTiming(3, { duration: 600 }), withTiming(1.5, { duration: 600 })),
      -1,
      true
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const boxStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    borderWidth: bw.value,
  }));

  const { x, y, w, h } = detection.position;
  const TOP_OFFSET = 130;
  const AVAILABLE_HEIGHT = SH - TOP_OFFSET - 200;

  return (
    <Animated.View
      style={[
        styles.detectionBox,
        {
          left: x * SW,
          top: TOP_OFFSET + y * AVAILABLE_HEIGHT,
          width: w * SW,
          height: h * AVAILABLE_HEIGHT,
          borderColor: color,
        },
        boxStyle,
      ]}
      pointerEvents="none"
    >
      <View style={[styles.detectionLabel, { backgroundColor: `${color}E6` }]}>
        <Text style={styles.detectionLabelText}>{detection.label.toUpperCase()}</Text>
        <Text style={styles.detectionConfidence}>{Math.round(detection.confidence * 100)}%</Text>
      </View>
    </Animated.View>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function CameraHUD() {
  const insets = useSafeAreaInsets();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [locationPermission, requestLocationPermission] = Location.useForegroundPermissions();

  const cameraRef = useRef<CameraView>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMonitoringRef = useRef(false);
  const isAnalyzingRef = useRef(false);
  const currentModeRef = useRef<MonitoringMode>('general');
  const currentLocationRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const intervalRef = useRef(10000);

  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detections, setDetections] = useState<DetectedObject[]>([]);
  const [isAlertMode, setIsAlertMode] = useState(false);
  const [alertDescription, setAlertDescription] = useState('');
  const [mode, setMode] = useState<MonitoringMode>('general');
  const [recentEvents, setRecentEvents] = useState<DetectionEvent[]>([]);
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showTray, setShowTray] = useState(false);
  const [showSOS, setShowSOS] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [settings, setSettings] = useState<AppSettings>({
    monitoringMode: 'general',
    powerSaverMode: false,
    analysisIntervalSeconds: 10,
    emergencyContacts: [],
  });

  // Sync refs
  useEffect(() => { isMonitoringRef.current = isMonitoring; }, [isMonitoring]);
  useEffect(() => { currentModeRef.current = mode; }, [mode]);
  useEffect(() => { currentLocationRef.current = currentLocation; }, [currentLocation]);

  // Clock
  useEffect(() => {
    const tick = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Load settings + events on mount
  useEffect(() => {
    (async () => {
      const s = await loadSettings();
      setSettings(s);
      setMode(s.monitoringMode);
      intervalRef.current = (s.powerSaverMode ? 30 : s.analysisIntervalSeconds) * 1000;
      const events = await loadEvents();
      setRecentEvents(events.slice(0, 10));
    })();
  }, []);

  // Sync interval from settings
  useEffect(() => {
    intervalRef.current = (settings.powerSaverMode ? 30 : settings.analysisIntervalSeconds) * 1000;
  }, [settings]);

  // Location
  useEffect(() => {
    if (!locationPermission?.granted) return;
    let sub: Location.LocationSubscription | undefined;
    (async () => {
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 15000, distanceInterval: 20 },
        (loc) => {
          setCurrentLocation(loc.coords);
        }
      );
    })();
    return () => { sub?.remove(); };
  }, [locationPermission?.granted]);

  useEffect(() => {
    (async () => {
      if (!locationPermission?.granted) {
        await requestLocationPermission();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-request camera permission on mount
  useEffect(() => {
    if (cameraPermission !== null && !cameraPermission.granted && cameraPermission.canAskAgain) {
      requestCameraPermission();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraPermission]);

  // AI Hook
  const { analyzeImage } = useImageAnalysis({
    onSuccess: (data: string) => {
      const parsed = parseAIAnalysis(data, currentModeRef.current);
      const visibleObjects = parsed.objects.filter((o) => o.type !== 'clear');
      setDetections(visibleObjects);

      if (parsed.isSuspicious) {
        setIsAlertMode(true);
        setAlertDescription(parsed.rawAnalysis.substring(0, 250));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else if (visibleObjects.length > 0) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }

      if (visibleObjects.length > 0) {
        const event = createDetectionEvent(parsed, currentLocationRef.current, currentModeRef.current);
        saveEvent(event);
        setRecentEvents((prev) => [event, ...prev.slice(0, 9)]);
      }
    },
    onError: (err) => {
      console.error('Vigileye AI error:', err);
    },
  });

  // Analysis loop
  const scheduleAnalysis = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      if (!isMonitoringRef.current) return;
      if (isAnalyzingRef.current || !cameraRef.current) {
        scheduleAnalysis();
        return;
      }
      try {
        isAnalyzingRef.current = true;
        setIsAnalyzing(true);
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.4,
          skipProcessing: true,
          exif: false,
        });
        if (photo?.uri) {
          const prompt = currentModeRef.current === 'general' ? SURVEILLANCE_PROMPT : TRAFFIC_PROMPT;
          await analyzeImage({ imageUrl: photo.uri, prompt });
        }
      } catch (err) {
        console.error('Frame capture error:', err);
      } finally {
        isAnalyzingRef.current = false;
        setIsAnalyzing(false);
        if (isMonitoringRef.current) scheduleAnalysis();
      }
    }, intervalRef.current);
  }, [analyzeImage]);

  // Toggle monitoring
  const toggleMonitoring = useCallback(() => {
    if (isMonitoring) {
      setIsMonitoring(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      setDetections([]);
      setIsAlertMode(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      setIsMonitoring(true);
      setIsAlertMode(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => scheduleAnalysis(), 1500);
    }
  }, [isMonitoring, scheduleAnalysis]);

  const dismissAlert = useCallback(() => {
    setIsAlertMode(false);
    setAlertDescription('');
    setDetections([]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const triggerSOS = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setShowSOS(true);
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // ── Permission screens ───────────────────────────────────────────────────────
  if (!cameraPermission) {
    return (
      <View style={styles.permContainer}>
        <ActivityIndicator size="large" color={Colors.electricBlue} />
        <Text style={styles.permBody}>Initializing camera…</Text>
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <View style={styles.permContainer}>
        <Ionicons name="eye-off" size={56} color={Colors.textTertiary} />
        <Text style={styles.permTitle}>Camera Access Required</Text>
        <Text style={styles.permBody}>
          Vigileye needs camera access to monitor your environment for threats and safety incidents.
        </Text>
        <TouchableOpacity style={styles.permButton} onPress={requestCameraPermission}>
          <Text style={styles.permButtonText}>GRANT CAMERA ACCESS</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Status helpers ────────────────────────────────────────────────────────────
  const statusColor = isAlertMode
    ? Colors.alertRed
    : isAnalyzing
    ? Colors.warning
    : isMonitoring
    ? Colors.neonMint
    : Colors.textTertiary;

  const statusText = isAlertMode
    ? 'ALERT'
    : isAnalyzing
    ? 'ANALYZING'
    : isMonitoring
    ? 'ACTIVE'
    : 'STANDBY';

  const bracketColor = isAlertMode ? Colors.alertRed : Colors.electricBlue;
  const timeStr = currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

  return (
    <View style={styles.container}>
      {/* ── Camera View ── fills container, overlays stack absolutely on top */}
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />

      {/* ── Top gradient ── */}
      <View style={styles.topGradient} pointerEvents="none" />
      <View style={styles.bottomGradient} pointerEvents="none" />

      {/* ── Top bar ── */}
      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <View style={styles.logoRow}>
          <PulsingDot color={statusColor} />
          <Text style={styles.logoText}>VIGILEYE</Text>
        </View>

        {/* Mode toggle */}
        <View style={styles.modeToggle}>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'general' && styles.modeBtnActive]}
            onPress={() => { setMode('general'); currentModeRef.current = 'general'; }}
          >
            <Text style={[styles.modeBtnText, mode === 'general' && styles.modeBtnTextActive]}>
              GENERAL
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'traffic' && styles.modeBtnActive]}
            onPress={() => { setMode('traffic'); currentModeRef.current = 'traffic'; }}
          >
            <Text style={[styles.modeBtnText, mode === 'traffic' && styles.modeBtnTextActive]}>
              TRAFFIC
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.topRight}>
          <Text style={[styles.statusText, { color: statusColor }]}>{statusText}</Text>
          <Text style={styles.clockText}>{timeStr}</Text>
        </View>
      </View>

      {/* ── AI badge ── */}
      <View style={styles.aiBadge} pointerEvents="none">
        <View style={styles.aiBadgeDot} />
        <Text style={styles.aiBadgeText}>NEWELL AI</Text>
      </View>

      {/* ── Corner brackets ── */}
      <CornerBrackets color={bracketColor} />

      {/* ── Scan line (when monitoring) ── */}
      {isMonitoring && <ScanLine />}

      {/* ── Detection bounding boxes ── */}
      {detections.map((d) => (
        <DetectionBox key={d.id} detection={d} />
      ))}

      {/* ── Alert overlay ── */}
      {isAlertMode && (
        <AlertOverlay message={alertDescription} onDismiss={dismissAlert} onSOS={triggerSOS} />
      )}

      {/* ── Bottom controls ── */}
      <View
        style={[styles.bottomSection, { paddingBottom: insets.bottom + 68 }]}
        pointerEvents="box-none"
      >
        {/* Control row */}
        <View style={styles.controlRow}>
          {/* Evidence */}
          <TouchableOpacity style={styles.sideBtn} onPress={() => setShowTray(true)}>
            <View style={styles.sideBtnIcon}>
              <Ionicons name="time" size={22} color={Colors.electricBlue} />
            </View>
            <Text style={styles.sideBtnText}>EVIDENCE</Text>
          </TouchableOpacity>

          {/* Main monitoring button — wide pill with camera icon */}
          <TouchableOpacity
            style={[styles.mainBtn, isMonitoring && styles.mainBtnActive]}
            onPress={toggleMonitoring}
          >
            <Ionicons
              name={isMonitoring ? 'stop-circle-outline' : 'camera'}
              size={22}
              color={Colors.white}
            />
            <Text style={styles.mainBtnText}>
              {isMonitoring ? 'STOP' : 'START MONITORING'}
            </Text>
          </TouchableOpacity>

          {/* SOS */}
          <TouchableOpacity style={[styles.sideBtn, styles.sosBtnOuter]} onPress={triggerSOS}>
            <View style={[styles.sideBtnIcon, styles.sosIconBg]}>
              <Ionicons name="flash" size={22} color={Colors.alertRed} />
            </View>
            <Text style={[styles.sideBtnText, { color: Colors.alertRed }]}>SOS</Text>
          </TouchableOpacity>
        </View>

        {/* Activity tray toggle */}
        <TouchableOpacity style={styles.trayToggle} onPress={() => setShowTray(!showTray)}>
          <View style={styles.trayHandle} />
          <View style={styles.trayToggleRow}>
            <Text style={styles.trayToggleText}>RECENT ACTIVITY</Text>
            {recentEvents.length > 0 && (
              <View style={styles.eventCount}>
                <Text style={styles.eventCountText}>{Math.min(recentEvents.length, 99)}</Text>
              </View>
            )}
            <Ionicons
              name={showTray ? 'chevron-down' : 'chevron-up'}
              size={14}
              color={Colors.textTertiary}
            />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── Activity Tray ── */}
      <ActivityTray
        visible={showTray}
        events={recentEvents}
        onClose={() => setShowTray(false)}
        insets={insets}
      />

      {/* ── SOS Modal ── */}
      <SOSModal
        visible={showSOS}
        events={recentEvents}
        location={currentLocation}
        onClose={() => setShowSOS(false)}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 160,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 260,
    backgroundColor: 'rgba(0,0,0,0)',
  },
  // ── Permissions ──
  permContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 16,
  },
  permTitle: {
    color: Colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  permBody: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  permButton: {
    backgroundColor: Colors.electricBlue,
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 14,
    marginTop: 8,
  },
  permButtonText: {
    color: Colors.white,
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 1,
  },
  // ── Top bar ──
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    zIndex: 10,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 90,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  logoText: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(44,44,46,0.8)',
    borderRadius: 8,
    padding: 2,
    gap: 2,
  },
  modeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  modeBtnActive: {
    backgroundColor: Colors.electricBlue,
  },
  modeBtnText: {
    color: Colors.textTertiary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  modeBtnTextActive: {
    color: Colors.white,
  },
  topRight: {
    alignItems: 'flex-end',
    minWidth: 90,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  clockText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  // ── AI badge ──
  aiBadge: {
    position: 'absolute',
    top: 110,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,122,255,0.15)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(0,122,255,0.4)',
    zIndex: 5,
  },
  aiBadgeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.electricBlue,
  },
  aiBadgeText: {
    color: Colors.electricBlue,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  // ── Corner brackets ──
  cornerBase: {
    position: 'absolute',
    zIndex: 5,
  },
  cornerTL: {
    top: 105,
    left: 16,
  },
  cornerTR: {
    top: 105,
    right: 16,
  },
  cornerBL: {
    bottom: 250,
    left: 16,
  },
  cornerBR: {
    bottom: 250,
    right: 16,
  },
  // ── Detection boxes ──
  detectionBox: {
    position: 'absolute',
    zIndex: 8,
  },
  detectionLabel: {
    position: 'absolute',
    top: -22,
    left: -1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    gap: 6,
  },
  detectionLabelText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  detectionConfidence: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 9,
    fontWeight: '600',
  },
  // ── Bottom section ──
  bottomSection: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sideBtn: {
    alignItems: 'center',
    gap: 5,
  },
  sideBtnIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,122,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,122,255,0.4)',
  },
  sosIconBg: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderColor: 'rgba(255,59,48,0.4)',
  },
  sosBtnOuter: {},
  sideBtnText: {
    color: Colors.electricBlue,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  mainBtn: {
    flex: 1,
    marginHorizontal: 14,
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.electricBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    shadowColor: Colors.electricBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  mainBtnActive: {
    backgroundColor: '#FF3B30',
    shadowColor: '#FF3B30',
  },
  mainBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  // ── Tray toggle ──
  trayToggle: {
    marginHorizontal: 16,
    backgroundColor: 'rgba(28,28,30,0.95)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  trayHandle: {
    width: 28,
    height: 3,
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
  trayToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trayToggleText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  eventCount: {
    backgroundColor: Colors.electricBlue,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  eventCountText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
});
