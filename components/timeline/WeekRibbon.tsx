import React, { useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, textStyles } from '@/constants/theme';
import { toLocalDateKey } from '@/utils/date';
import { useTimelineStore } from '@/stores/timelineStore';

export const getWeekWindow = (date: Date): Date[] => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  // day is 0 (Sun) to 6 (Sat). We want Mon (1) to Sun (7).
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);

  const week: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const nextDay = new Date(monday);
    nextDay.setDate(monday.getDate() + i);
    week.push(nextDay);
  }
  return week;
};

const getBlockColor = (type: string) => {
  switch (type) {
    case 'deep': return colors.info;
    case 'shallow': return colors.warning;
    case 'rest': return colors.textSecondary;
    case 'fuel': return colors.success;
    case 'train': return colors.primary;
    case 'calendar': return colors.borderLight;
    default: return colors.primary;
  }
};

interface WeekRibbonProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}

export const WeekRibbon: React.FC<WeekRibbonProps> = ({ selectedDate, onSelectDate }) => {
  const weekDays = useMemo(() => getWeekWindow(selectedDate), [selectedDate]);
  const blocks = useTimelineStore(s => s.blocks);

  const goToday = useCallback(() => {
    onSelectDate(new Date());
  }, [onSelectDate]);

  const goPrevWeek = useCallback(() => {
    const prev = new Date(selectedDate);
    prev.setDate(prev.getDate() - 7);
    onSelectDate(prev);
  }, [selectedDate, onSelectDate]);

  const goNextWeek = useCallback(() => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 7);
    onSelectDate(next);
  }, [selectedDate, onSelectDate]);

  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (evt, gestureState) => Math.abs(gestureState.dx) > 20,
    onPanResponderRelease: (evt, gestureState) => {
      if (gestureState.dx > 50) {
        goPrevWeek();
      } else if (gestureState.dx < -50) {
        goNextWeek();
      }
    }
  }), [goPrevWeek, goNextWeek]);

  const displayDate = selectedDate.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const todayKey = toLocalDateKey(new Date());
  const selectedKey = toLocalDateKey(selectedDate);

  return (
    <View style={styles.container}>
      <Pressable onPress={goToday} style={styles.header}>
        <Text style={styles.headerText}>{displayDate} ›</Text>
      </Pressable>

      <View style={styles.ribbonWrapper} {...panResponder.panHandlers}>
        <Pressable onPress={goPrevWeek} hitSlop={12} style={styles.arrowButton}>
          <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
        </Pressable>

        <View style={styles.daysContainer}>
          {weekDays.map(day => {
            const dateKey = toLocalDateKey(day);
            const isToday = dateKey === todayKey;
            const isSelected = dateKey === selectedKey;
            const dayLabel = day.toLocaleDateString('en-US', { weekday: 'short' });
            const dayNum = day.getDate();
            
            const dayBlocks = blocks.filter(b => b.date === dateKey);
            const uniqueTypes = Array.from(new Set(dayBlocks.map(b => b.type)));
            const dots = uniqueTypes.slice(0, 3);
            const hasMore = uniqueTypes.length > 3;

            return (
              <Pressable
                key={dateKey}
                onPress={() => onSelectDate(day)}
                style={styles.dayCell}
              >
                <Text style={[styles.dayLabel, isSelected && styles.selectedText]}>{dayLabel}</Text>
                
                <View style={[
                  styles.dayNumCircle,
                  isSelected && styles.selectedCircle,
                  isToday && !isSelected && styles.todayCircle
                ]}>
                  <Text style={[styles.dayNum, isSelected && styles.selectedNumText]}>{dayNum}</Text>
                </View>

                <View style={styles.dotsRow}>
                  {dots.map((type, i) => (
                    <View key={i} style={[styles.dot, { backgroundColor: getBlockColor(type) }]} />
                  ))}
                  {hasMore && <Text style={styles.moreDots}>+</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={goNextWeek} hitSlop={12} style={styles.arrowButton}>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.card,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerText: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.lg,
    color: colors.textPrimary,
  },
  ribbonWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrowButton: {
    width: 30,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  dayCell: {
    alignItems: 'center',
    width: 36,
  },
  dayLabel: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    fontSize: 10,
  },
  selectedText: {
    color: colors.primary,
  },
  dayNumCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  selectedCircle: {
    backgroundColor: colors.primary,
  },
  todayCircle: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  dayNum: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.sm,
    color: colors.textPrimary,
  },
  selectedNumText: {
    color: colors.textInverse,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 8,
    gap: 2,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  moreDots: {
    fontFamily: typography.fontFamily.mono,
    fontSize: 8,
    color: colors.textSecondary,
    marginLeft: 1,
  },
});
