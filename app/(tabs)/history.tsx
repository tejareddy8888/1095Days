import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Calendar } from 'react-native-calendars';
import { colors, spacing, textStyles, borderRadius, shadows, typography } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { useHikingStore } from '@/stores/hikingStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { formatDistance, formatElevation, elevationUnit } from '@/utils/gps';
import { Workout } from '@/types';

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function getIsoDate(timestamp: number) {
  return new Date(timestamp).toISOString().split('T')[0];
}

export default function HistoryScreen() {
  const { history } = useWorkoutStore();
  const { hikeHistory } = useHikingStore();
  const { getExerciseById } = useExerciseStore();
  const { userProfile } = useSettingsStore();
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedDate, setSelectedDate] = useState(getIsoDate(Date.now()));

  // Unify history items sorted chronologically
  const combinedHistory = useMemo(() => {
    const workouts = history.map((w) => ({ ...w, type: 'workout' as const }));
    const hikes = hikeHistory.map((h) => ({ ...h, type: 'hike' as const }));
    return [...workouts, ...hikes].sort((a, b) => b.startedAt - a.startedAt);
  }, [history, hikeHistory]);

  const markedDates = useMemo(() => {
    const marks: any = {};
    combinedHistory.forEach((item) => {
      const date = getIsoDate(item.completedAt || item.startedAt);
      marks[date] = { 
        marked: true, 
        dotColor: item.type === 'hike' ? '#10B981' : colors.primary,
      };
    });
    
    // Add selection highlight
    if (marks[selectedDate]) {
      marks[selectedDate] = { 
        ...marks[selectedDate], 
        selected: true, 
        selectedColor: colors.primary 
      };
    } else {
      marks[selectedDate] = { 
        selected: true, 
        selectedColor: colors.primary + '40' 
      };
    }
    
    return marks;
  }, [combinedHistory, selectedDate]);

  const filteredHistory = useMemo(() => {
    if (viewMode === 'list') return combinedHistory;
    return combinedHistory.filter((item) => getIsoDate(item.completedAt || item.startedAt) === selectedDate);
  }, [combinedHistory, viewMode, selectedDate]);

  const renderHistoryItem = (item: any) => {
    const isHike = item.type === 'hike';
    
    if (isHike) {
      return (
        <Pressable
          key={item.id}
          style={styles.workoutCard}
          onPress={() => router.push({
            pathname: '/hike-summary',
            params: { id: item.id }
          })}
        >
          <View style={styles.cardHeader}>
            <View>
              <Text style={[styles.workoutName, { color: '#10B981' }]}>
                {item.name || 'Hike'}
              </Text>
              <Text style={styles.workoutDate}>
                {formatDate(item.completedAt || item.startedAt)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          </View>

          <View style={styles.exercisePreview}>
            <Text style={styles.exerciseText} numberOfLines={1}>
              {item.notes || 'GPS tracked hike with Polar H10'}
            </Text>
          </View>

          <View style={styles.cardFooter}>
            <View style={styles.stat}>
              <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.statText}>
                {Math.floor((item.duration || 0) / 60)}m
              </Text>
            </View>
            <View style={styles.stat}>
              <Ionicons name="footsteps-outline" size={14} color="#10B981" />
              <Text style={styles.statText}>
                {formatDistance(item.totalDistance, userProfile.distanceUnit)} {userProfile.distanceUnit}
              </Text>
            </View>
            <View style={styles.stat}>
              <Ionicons name="trending-up-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.statText}>
                +{formatElevation(item.elevationGain, userProfile.distanceUnit)} {elevationUnit(userProfile.distanceUnit)}
              </Text>
            </View>
            {item.averageHeartRate && (
              <View style={styles.stat}>
                <Ionicons name="heart-outline" size={14} color={colors.primary} />
                <Text style={styles.statText}>{item.averageHeartRate} BPM</Text>
              </View>
            )}
          </View>
        </Pressable>
      );
    }

    return (
      <Pressable
        key={item.id}
        style={styles.workoutCard}
        onPress={() => router.push({
          pathname: '/workout-summary/[id]',
          params: { id: item.id }
        })}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.workoutName}>
              {item.name || 'Untitled Workout'}
            </Text>
            <Text style={styles.workoutDate}>
              {formatDate(item.completedAt || item.startedAt)}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
        </View>

        <View style={styles.exercisePreview}>
          <Text style={styles.exerciseText} numberOfLines={1}>
            {item.exercises.map((ex: any) => getExerciseById(ex.exerciseId)?.name).join(', ')}
          </Text>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.stat}>
            <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.statText}>
              {Math.floor((item.duration || 0) / 60)}m
            </Text>
          </View>
          {(item.calories || 0) > 0 && (
            <View style={styles.stat}>
              <Ionicons name="flame-outline" size={14} color={colors.primary} />
              <Text style={styles.statText}>{item.calories} kcal</Text>
            </View>
          )}
          {item.rpe !== undefined && item.rpe !== null && (
            <View style={styles.stat}>
              <Text style={styles.statText}>RPE {item.rpe}</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <View style={styles.toggleContainer}>
          <Pressable 
            style={[styles.toggleButton, viewMode === 'list' && styles.toggleActive]} 
            onPress={() => setViewMode('list')}
          >
            <Ionicons name="list" size={18} color={viewMode === 'list' ? colors.primary : colors.textTertiary} />
          </Pressable>
          <Pressable 
            style={[styles.toggleButton, viewMode === 'calendar' && styles.toggleActive]} 
            onPress={() => setViewMode('calendar')}
          >
            <Ionicons name="calendar" size={18} color={viewMode === 'calendar' ? colors.primary : colors.textTertiary} />
          </Pressable>
        </View>
      </View>

      {viewMode === 'calendar' && (
        <View style={styles.calendarWrapper}>
          <Calendar
            theme={{
              backgroundColor: colors.background,
              calendarBackground: colors.background,
              textSectionTitleColor: colors.textTertiary,
              selectedDayBackgroundColor: colors.primary,
              selectedDayTextColor: colors.white,
              todayTextColor: colors.primary,
              dayTextColor: colors.textSecondary,
              textDisabledColor: colors.border,
              dotColor: colors.primary,
              selectedDotColor: colors.white,
              arrowColor: colors.primary,
              monthTextColor: colors.textPrimary,
              indicatorColor: colors.primary,
              textDayFontFamily: typography.fontFamily.monoSemibold,
              textMonthFontFamily: typography.fontFamily.display,
              textDayHeaderFontFamily: typography.fontFamily.semibold,
              textDayFontWeight: '500',
              textMonthFontWeight: 'bold',
              textDayHeaderFontWeight: '500',
              textDayFontSize: 14,
              textMonthFontSize: 18,
              textDayHeaderFontSize: 12,
            }}
            markedDates={markedDates}
            onDayPress={(day: any) => setSelectedDate(day.dateString)}
          />
        </View>
      )}

      {filteredHistory.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>{viewMode === 'calendar' ? '📅' : '📋'}</Text>
          <Text style={styles.emptyText}>
            {viewMode === 'calendar' ? 'No workouts on this day' : 'No workouts logged yet'}
          </Text>
          {viewMode === 'list' && (
            <Text style={styles.emptySubtext}>
              Complete your first workout to see it here
            </Text>
          )}
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.list}>
            {filteredHistory.map(renderHistoryItem)}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: {
    ...textStyles.h1,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  toggleActive: {
    backgroundColor: colors.background,
    ...shadows.sm,
  },
  calendarWrapper: {
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing['6xl'],
  },
  list: {
    gap: spacing.md,
  },
  workoutCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  workoutName: {
    ...textStyles.h4,
    color: colors.primary,
  },
  workoutDate: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  exercisePreview: {
    marginVertical: spacing.xs,
  },
  exerciseText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  cardFooter: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing['7xl'],
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.lg,
  },
  emptyText: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...textStyles.bodySmall,
    textAlign: 'center',
    paddingHorizontal: spacing['4xl'],
  },
});
