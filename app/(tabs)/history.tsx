import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Calendar } from 'react-native-calendars';
import { colors, spacing, textStyles, borderRadius, shadows } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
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
  const { getExerciseById } = useExerciseStore();
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedDate, setSelectedDate] = useState(getIsoDate(Date.now()));

  const markedDates = useMemo(() => {
    const marks: any = {};
    history.forEach((wk) => {
      const date = getIsoDate(wk.completedAt || wk.startedAt);
      marks[date] = { 
        marked: true, 
        dotColor: colors.primary,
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
  }, [history, selectedDate]);

  const filteredHistory = useMemo(() => {
    if (viewMode === 'list') return history;
    return history.filter((wk) => getIsoDate(wk.completedAt || wk.startedAt) === selectedDate);
  }, [history, viewMode, selectedDate]);

  const renderWorkoutCard = (workout: Workout) => (
    <Pressable
      key={workout.id}
      style={styles.workoutCard}
      onPress={() => router.push({
        pathname: '/workout-summary/[id]',
        params: { id: workout.id }
      })}
    >
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.workoutName}>
            {workout.name || 'Untitled Workout'}
          </Text>
          <Text style={styles.workoutDate}>
            {formatDate(workout.completedAt || workout.startedAt)}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
      </View>

      <View style={styles.exercisePreview}>
        <Text style={styles.exerciseText} numberOfLines={1}>
          {workout.exercises.map((ex) => getExerciseById(ex.exerciseId)?.name).join(', ')}
        </Text>
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.stat}>
          <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.statText}>
            {Math.floor((workout.duration || 0) / 60)}m
          </Text>
        </View>
        {(workout.calories || 0) > 0 && (
          <View style={styles.stat}>
            <Ionicons name="flame-outline" size={14} color={colors.primary} />
            <Text style={styles.statText}>{workout.calories} kcal</Text>
          </View>
        )}
        {workout.rpe !== undefined && workout.rpe !== null && (
          <View style={styles.stat}>
            <Text style={styles.statText}>RPE {workout.rpe}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );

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
              selectedDayTextColor: '#ffffff',
              todayTextColor: colors.primary,
              dayTextColor: colors.textSecondary,
              textDisabledColor: colors.border,
              dotColor: colors.primary,
              selectedDotColor: '#ffffff',
              arrowColor: colors.primary,
              monthTextColor: colors.textSecondary,
              indicatorColor: colors.primary,
              textDayFontWeight: '500',
              textMonthFontWeight: 'bold',
              textDayHeaderFontWeight: '500',
              textDayFontSize: 14,
              textMonthFontSize: 16,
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
            {filteredHistory.map(renderWorkoutCard)}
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
