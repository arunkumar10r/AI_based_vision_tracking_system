import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';

interface AlertOverlayProps {
  message: string;
  onDismiss: () => void;
  onSOS: () => void;
}

export function AlertOverlay({ message, onDismiss, onSOS }: AlertOverlayProps) {
  const borderWidth = useSharedValue(2);
  const bannerOpacity = useSharedValue(1);

  useEffect(() => {
    borderWidth.value = withRepeat(
      withSequence(
        withTiming(6, { duration: 350 }),
        withTiming(2, { duration: 350 })
      ),
      -1,
      false
    );
    bannerOpacity.value = withRepeat(
      withSequence(
        withTiming(0.5, { duration: 500 }),
        withTiming(1, { duration: 500 })
      ),
      -1,
      false
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const borderStyle = useAnimatedStyle(() => ({
    borderWidth: borderWidth.value,
  }));

  const bannerStyle = useAnimatedStyle(() => ({
    opacity: bannerOpacity.value,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Red overlay tint */}
      <View style={styles.redOverlay} pointerEvents="none" />

      {/* Pulsing border */}
      <Animated.View
        style={[styles.pulseBorder, borderStyle]}
        pointerEvents="none"
      />

      {/* Alert Banner */}
      <Animated.View style={[styles.alertBanner, bannerStyle]}>
        <Ionicons name="warning" size={18} color={Colors.white} />
        <Text style={styles.alertBannerText}>SUSPICIOUS ACTIVITY DETECTED</Text>
        <Ionicons name="warning" size={18} color={Colors.white} />
      </Animated.View>

      {/* Alert Message */}
      <View style={styles.messageContainer}>
        <Text style={styles.messageText} numberOfLines={3}>
          {message || 'Anomalous behavior detected in monitoring zone.'}
        </Text>
      </View>

      {/* Action buttons at bottom */}
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.ignoreButton} onPress={onDismiss}>
          <Text style={styles.ignoreText}>IGNORE</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sosButton} onPress={onSOS}>
          <Ionicons name="flash" size={18} color={Colors.white} />
          <Text style={styles.sosText}>SOS REPORT</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  redOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,59,48,0.1)',
  },
  pulseBorder: {
    ...StyleSheet.absoluteFillObject,
    borderColor: Colors.alertRed,
    margin: 0,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.alertRed,
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 8,
    marginTop: 100,
    marginHorizontal: 16,
    borderRadius: 8,
  },
  alertBannerText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  messageContainer: {
    marginTop: 12,
    marginHorizontal: 20,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.alertRed,
  },
  messageText: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  actionRow: {
    position: 'absolute',
    bottom: 160,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 12,
  },
  ignoreButton: {
    flex: 1,
    backgroundColor: 'rgba(44,44,46,0.9)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ignoreText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sosButton: {
    flex: 2,
    backgroundColor: Colors.alertRed,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  sosText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
