import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { DetectionEvent, DetectionType } from '@/types/vigileye';
import { loadEvents, deleteEvent, clearAllEvents } from '@/utils/storage';
import { getDetectionColor, getDetectionIcon, formatCoordinates } from '@/utils/detectionParser';

type FilterType = 'all' | DetectionType;

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'ALL' },
  { key: 'suspicious', label: 'SUSPICIOUS' },
  { key: 'person', label: 'PERSONS' },
  { key: 'vehicle', label: 'VEHICLES' },
];

function EventCard({
  event,
  onDelete,
}: {
  event: DetectionEvent;
  onDelete: (id: string) => void;
}) {
  const color = getDetectionColor(event.type);
  const icon = getDetectionIcon(event.type);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    if (isToday) {
      return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Event',
      'Remove this event from the Evidence Vault?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(event.id),
        },
      ]
    );
  };

  return (
    <View style={[styles.card, event.isSuspicious && styles.cardAlert]}>
      {/* Left accent */}
      <View style={[styles.cardAccent, { backgroundColor: color }]} />

      {/* Icon */}
      <View style={[styles.cardIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>

      {/* Content */}
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardLabel, { color }]} numberOfLines={1}>
            {event.label}
          </Text>
          {event.isSuspicious && (
            <View style={styles.alertTag}>
              <Ionicons name="warning" size={10} color={Colors.alertRed} />
              <Text style={styles.alertTagText}>ALERT</Text>
            </View>
          )}
        </View>
        <Text style={styles.cardTime}>{formatTime(event.timestamp)}</Text>
        {event.description.length > 0 && (
          <Text style={styles.cardDescription} numberOfLines={2}>
            {event.description}
          </Text>
        )}
        {event.latitude !== null && (
          <View style={styles.locationRow}>
            <Ionicons name="location" size={10} color={Colors.textTertiary} />
            <Text style={styles.locationText}>
              {formatCoordinates(event.latitude, event.longitude)}
            </Text>
          </View>
        )}
        <View style={styles.cardFooter}>
          <View style={[styles.modeBadge]}>
            <Text style={styles.modeBadgeText}>
              {event.mode === 'traffic' ? '🚗 TRAFFIC' : '🔍 GENERAL'}
            </Text>
          </View>
          {event.objects.length > 0 && (
            <Text style={styles.objectCount}>
              {event.objects.length} object{event.objects.length !== 1 ? 's' : ''} detected
            </Text>
          )}
        </View>
      </View>

      {/* Delete button */}
      <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
        <Ionicons name="trash-outline" size={16} color={Colors.textTertiary} />
      </TouchableOpacity>
    </View>
  );
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<DetectionEvent[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const data = await loadEvents();
    setEvents(data);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleDelete = useCallback(async (id: string) => {
    await deleteEvent(id);
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const handleClearAll = () => {
    Alert.alert(
      'Clear Evidence Vault',
      'This will permanently delete all recorded events. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await clearAllEvents();
            setEvents([]);
          },
        },
      ]
    );
  };

  const filteredEvents =
    filter === 'all' ? events : events.filter((e) => e.type === filter);

  const suspiciousCount = events.filter((e) => e.isSuspicious).length;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>EVIDENCE VAULT</Text>
          <Text style={styles.headerSubtitle}>
            {events.length} event{events.length !== 1 ? 's' : ''} recorded
            {suspiciousCount > 0 && ` · ${suspiciousCount} alert${suspiciousCount !== 1 ? 's' : ''}`}
          </Text>
        </View>
        {events.length > 0 && (
          <TouchableOpacity style={styles.clearBtn} onPress={handleClearAll}>
            <Ionicons name="trash" size={16} color={Colors.alertRed} />
          </TouchableOpacity>
        )}
      </View>

      {/* Stats row */}
      {events.length > 0 && (
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: Colors.neonMint }]}>
              {events.filter((e) => e.type === 'person').length}
            </Text>
            <Text style={styles.statLabel}>PERSONS</Text>
          </View>
          <View style={[styles.statCard, styles.statDivider]}>
            <Text style={[styles.statValue, { color: Colors.electricBlue }]}>
              {events.filter((e) => e.type === 'vehicle').length}
            </Text>
            <Text style={styles.statLabel}>VEHICLES</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: Colors.alertRed }]}>
              {suspiciousCount}
            </Text>
            <Text style={styles.statLabel}>ALERTS</Text>
          </View>
        </View>
      )}

      {/* Filters */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => {
          const count =
            f.key === 'all'
              ? events.length
              : events.filter((e) => e.type === f.key).length;
          const isActive = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterBtn, isActive && styles.filterBtnActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                {f.label}
              </Text>
              {count > 0 && (
                <View style={[styles.filterCount, isActive && styles.filterCountActive]}>
                  <Text style={[styles.filterCountText, isActive && styles.filterCountTextActive]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Event list */}
      <FlatList
        data={filteredEvents}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <EventCard event={item} onDelete={handleDelete} />
        )}
        contentContainerStyle={[
          styles.listContent,
          filteredEvents.length === 0 && styles.listEmpty,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.electricBlue}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="shield-checkmark" size={56} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>
              {filter === 'all' ? 'No Events Recorded' : `No ${filter} events`}
            </Text>
            <Text style={styles.emptyBody}>
              {filter === 'all'
                ? 'Start monitoring to log detection events to the Evidence Vault'
                : `No ${filter} detections have been recorded yet`}
            </Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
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
  headerSubtitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  clearBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,59,48,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  statDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    color: Colors.textTertiary,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 5,
  },
  filterBtnActive: {
    backgroundColor: Colors.electricBlue,
    borderColor: Colors.electricBlue,
  },
  filterText: {
    color: Colors.textTertiary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  filterTextActive: {
    color: Colors.white,
  },
  filterCount: {
    backgroundColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: 'center',
  },
  filterCountActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  filterCountText: {
    color: Colors.textSecondary,
    fontSize: 9,
    fontWeight: '700',
  },
  filterCountTextActive: {
    color: Colors.white,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  listEmpty: {
    flex: 1,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardAlert: {
    borderColor: 'rgba(255,59,48,0.3)',
    backgroundColor: 'rgba(255,59,48,0.05)',
  },
  cardAccent: {
    width: 3,
  },
  cardIcon: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
    padding: 12,
    gap: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  alertTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,59,48,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  alertTagText: {
    color: Colors.alertRed,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardTime: {
    color: Colors.textTertiary,
    fontSize: 11,
  },
  cardDescription: {
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    color: Colors.textTertiary,
    fontSize: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  modeBadge: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  modeBadgeText: {
    color: Colors.textTertiary,
    fontSize: 9,
    fontWeight: '600',
  },
  objectCount: {
    color: Colors.textTertiary,
    fontSize: 10,
  },
  deleteBtn: {
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    color: Colors.textSecondary,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyBody: {
    color: Colors.textTertiary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
});
