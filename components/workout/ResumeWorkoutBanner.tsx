import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';

export default function ResumeWorkoutBanner() {
  const router = useRouter();
  const { draftWorkouts, resumeWorkout, discardDraft, activeWorkout } = useWorkoutStore();

  // Don't show resume prompt if there's already an active workout
  if (draftWorkouts.length === 0 || activeWorkout) return null;

  const latestDraft = draftWorkouts[0];

  const handleResume = () => {
    resumeWorkout(latestDraft.id);
    router.push('/active-workout');
  };

  const handleDiscard = () => {
    discardDraft(latestDraft.id);
  };

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Ionicons name="time" size={24} color={colors.primary} />
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>Unfinished Workout</Text>
        <Text style={styles.subtitle}>
          You have a draft from {new Date(latestDraft.startedAt).toLocaleDateString()}
        </Text>
        <View style={styles.actions}>
          <Pressable style={styles.resumeButton} onPress={handleResume}>
            <Text style={styles.resumeText}>Resume</Text>
          </Pressable>
          <Pressable style={styles.discardButton} onPress={handleDiscard}>
            <Text style={styles.discardText}>Discard</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.primary + '40',
    alignItems: 'center',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  content: {
    flex: 1,
  },
  title: {
    ...textStyles.h4,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  resumeButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
  },
  resumeText: {
    ...textStyles.labelSmall,
    color: colors.textInverse,
    fontWeight: '700',
  },
  discardButton: {
    backgroundColor: 'transparent',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  discardText: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
});
