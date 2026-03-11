import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { EdgeInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';
import { DetectionEvent } from '@/types/vigileye';
import { getDetectionColor, getDetectionIcon, formatCoordinates } from '@/utils/detectionParser';

interface ActivityTrayProps {
  visible: boolean;
  events: DetectionEvent[];
  onClose: () => void;
  insets: EdgeInsets;
}

export function ActivityTray({ visible, events, onClose, insets }: ActivityTrayProps) {
  const translateY = useSharedValue(300);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.value = withTiming(0, { duration: 350, easing: Easing.out(Easing.cubic) });
      opacity.value = withTiming(1, { duration: 300 });
    } else {
      translateY.value = withTiming(300, { duration: 300, easing: Easing.in(Easing.cubic) });
      opacity.value = withTiming(0, { duration: 250 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const trayStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const formatTime = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <Animated.View
      style={[
        styles.tray,
        { paddingBottom: insets.bottom + 70 },
        trayStyle,
      ]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <View style={styles.header}>
        <View style={styles.handle} />
        <Text style={styles.headerTitle}>RECENT ACTIVITY</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {events.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="shield-checkmark" size={32} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>No activity recorded yet</Text>
          <Text style={styles.emptySubText}>Start monitoring to log events</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.eventList}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {events.slice(0, 8).map((event) => {
            const color = getDetectionColor(event.type);
            const icon = getDetectionIcon(event.type);
            return (
              <View key={event.id} style={styles.eventCard}>
                <View style={[styles.eventIcon, { backgroundColor: `${color}20` }]}>
                  <Ionicons name={icon as any} size={16} color={color} />
                </View>
                <View style={styles.eventInfo}>
                  <Text style={styles.eventLabel}>{event.label}</Text>
                  <View style={styles.eventMeta}>
                    <Text style={styles.eventTime}>{formatTime(event.timestamp)}</Text>
                    {event.latitude !== null && (
                      <>
                        <Text style={styles.metaDot}>·</Text>
                        <Ionicons name="location" size={10} color={Colors.textTertiary} />
                        <Text style={styles.eventLocation}>
                          {formatCoordinates(event.latitude, event.longitude)}
                        </Text>
                      </>
                    )}
                  </View>
                </View>
                <View style={[styles.alertBadge, event.isSuspicious && styles.alertBadgeActive]}>
                  {event.isSuspicious && (
                    <Ionicons name="warning" size={12} color={Colors.alertRed} />
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tray: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(18,18,18,0.97)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: Colors.border,
    maxHeight: 340,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  handle: {
    width: 32,
    height: 4,
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: 2,
    position: 'absolute',
    top: 8,
    left: '50%',
    marginLeft: -16,
  },
  headerTitle: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textAlign: 'center',
    marginTop: 10,
  },
  closeButton: {
    padding: 4,
    marginTop: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  emptyText: {
    color: Colors.textTertiary,
    fontSize: 14,
    fontWeight: '600',
  },
  emptySubText: {
    color: Colors.textTertiary,
    fontSize: 12,
  },
  eventList: {
    paddingHorizontal: 12,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 12,
  },
  eventIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventInfo: {
    flex: 1,
  },
  eventLabel: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 3,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventTime: {
    color: Colors.textTertiary,
    fontSize: 11,
  },
  metaDot: {
    color: Colors.textTertiary,
    fontSize: 11,
  },
  eventLocation: {
    color: Colors.textTertiary,
    fontSize: 10,
  },
  alertBadge: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadgeActive: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderRadius: 10,
  },
});
