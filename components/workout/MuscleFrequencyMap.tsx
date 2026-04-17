import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { Workout, MuscleGroup } from '@/types';
import { useExerciseStore } from '@/stores/exerciseStore';

interface MuscleFrequencyMapProps {
  history: Workout[];
  days?: number;
}

export default function MuscleFrequencyMap({ history, days = 7 }: MuscleFrequencyMapProps) {
  const { getExerciseById } = useExerciseStore();

  const frequencyData = useMemo(() => {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const recentWorkouts = history.filter(wk => (wk.completedAt || wk.startedAt) >= cutoff);
    
    const counts: Record<string, number> = {};
    
    recentWorkouts.forEach(wk => {
      wk.exercises.forEach(wkEx => {
        const ex = getExerciseById(wkEx.exerciseId);
        if (!ex) return;
        
        const muscles = [...ex.primaryMuscles, ...ex.secondaryMuscles];
        const setCount = wkEx.sets.filter(s => s.completed).length;
        
        muscles.forEach(m => {
          counts[m] = (counts[m] || 0) + setCount;
        });
      });
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8); // Top 8 muscles
  }, [history, days, getExerciseById]);

  if (frequencyData.length === 0) return null;

  const maxCount = Math.max(...frequencyData.map(d => d[1]));

  return (
    <View style={styles.container}>
      {frequencyData.map(([muscle, count]) => (
        <View key={muscle} style={styles.row}>
          <Text style={styles.muscleName}>
            {muscle.charAt(0).toUpperCase() + muscle.slice(1)}
          </Text>
          <View style={styles.barContainer}>
            <View 
              style={[
                styles.bar, 
                { width: `${(count / maxCount) * 100}%` }
              ]} 
            />
          </View>
          <Text style={styles.countText}>{count} sets</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  muscleName: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
    width: 80,
  },
  barContainer: {
    flex: 1,
    height: 8,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: 4,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  countText: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    width: 50,
    textAlign: 'right',
    fontSize: 10,
  },
});
