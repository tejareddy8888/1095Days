import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { Button } from '@/components/ui';
import { useTemplateStore } from '@/stores/templateStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { useWorkoutStore } from '@/stores/workoutStore';
import { Template } from '@/types';

// ─── Template Card Component ──────────────────────────────────────────

interface TemplateCardProps {
  template: Template;
  onPress: (id: string) => void;
  onQuickStart: (id: string) => void;
}

function TemplateCard({ template, onPress, onQuickStart }: TemplateCardProps) {
  const { getExerciseById } = useExerciseStore();

  // Create a summary string: e.g., "Barbell Bench Press, Military Press, and 3 more"
  const getExerciseSummary = () => {
    if (template.exercises.length === 0) return 'No exercises';
    
    const firstTwo = template.exercises.slice(0, 2).map((te) => {
      const ex = getExerciseById(te.exerciseId);
      return ex ? ex.name : 'Unknown Exercise';
    });

    if (template.exercises.length <= 2) {
      return firstTwo.join(', ');
    }

    return `${firstTwo.join(', ')}, and ${template.exercises.length - 2} more`;
  };

  return (
    <Pressable 
      style={({ pressed }) => [styles.templateCard, pressed && styles.templateCardPressed]}
      onPress={() => onPress(template.id)}
    >
      <View style={styles.templateHeader}>
        <Text style={styles.templateName}>{template.name}</Text>
        <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
      </View>
      <Text style={styles.templateSummary}>{getExerciseSummary()}</Text>
      
      <View style={styles.templateFooter}>
        <Text style={styles.templateMeta}>
          {template.exercises.length} Exercises
        </Text>
        <Button 
          title="Start" 
          variant="primary" 
          size="sm" 
          onPress={() => onQuickStart(template.id)} 
        />
      </View>
    </Pressable>
  );
}

// ─── Screen ──────────────────────────────────────────────────────────

export default function WorkoutScreen() {
  const { templates } = useTemplateStore();
  const { activeWorkout } = useWorkoutStore();

  const handleCreateTemplate = () => {
    router.push('/template/new');
  };

  const handleTemplatePress = (id: string) => {
    router.push(`/template/${id}`);
  };

  const handleQuickStart = (id: string) => {
    console.log('Start workout with template:', id);
    // TODO: implement start workout flow in Phase 3
    router.push(`/active-workout?templateId=${id}`);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView 
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Workout</Text>
        </View>

        {/* Active Workout Quick Link */}
        {activeWorkout && (
          <Pressable 
            style={styles.activeWorkoutCard}
            onPress={() => router.push('/active-workout')}
          >
            <View style={styles.activeWorkoutInfo}>
              <Ionicons name="fitness" size={24} color={colors.primary} />
              <View>
                <Text style={styles.activeWorkoutTitle}>Active: {activeWorkout.name || 'Quick Workout'}</Text>
                <Text style={styles.activeWorkoutSub}>In Progress — Tap to resume</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          </Pressable>
        )}

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <Text style={styles.sectionLabel}>Quick Start</Text>
          <Button 
            title="Start Empty Workout" 
            variant="primary"
            icon={<Ionicons name="add" size={20} color={colors.textInverse} />}
            onPress={() => {
              console.log('Start empty workout');
              router.push('/active-workout');
            }}
            style={styles.startEmptyButton}
          />
        </View>

        {/* Templates Section */}
        <View style={styles.templatesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>My Templates</Text>
            <Pressable onPress={handleCreateTemplate} style={styles.addTemplateButton}>
              <Ionicons name="add-circle" size={20} color={colors.primary} />
              <Text style={styles.addTemplateText}>New</Text>
            </Pressable>
          </View>

          {templates.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>📝</Text>
              <Text style={styles.emptyText}>No templates yet</Text>
              <Text style={styles.emptySubtext}>Create one to get started quickly next time.</Text>
            </View>
          ) : (
            <View style={styles.templateList}>
              {templates.map((template) => (
                <TemplateCard 
                  key={template.id} 
                  template={template} 
                  onPress={handleTemplatePress}
                  onQuickStart={handleQuickStart}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.xl,
    paddingTop: spacing.sm,
  },
  title: {
    ...textStyles.h1,
  },
  sectionLabel: {
    ...textStyles.label,
    marginBottom: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  quickActions: {
    marginBottom: spacing['3xl'],
  },
  startEmptyButton: {
    paddingVertical: spacing.lg,
  },
  activeWorkoutCard: {
    backgroundColor: colors.primaryMuted,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing['2xl'],
    borderWidth: 1,
    borderColor: colors.primary,
  },
  activeWorkoutInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  activeWorkoutTitle: {
    ...textStyles.h4,
    color: colors.textPrimary,
  },
  activeWorkoutSub: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  templatesSection: {
    flex: 1,
  },
  addTemplateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  addTemplateText: {
    ...textStyles.body,
    fontWeight: '600',
    color: colors.primary,
  },
  templateList: {
    gap: spacing.md,
  },
  templateCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  templateCardPressed: {
    backgroundColor: colors.backgroundTertiary,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  templateName: {
    ...textStyles.h4,
    flex: 1,
    marginRight: spacing.sm,
  },
  templateSummary: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  templateFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  templateMeta: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  emptyState: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing['4xl'],
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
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
    color: colors.textTertiary,
    textAlign: 'center',
  },
  bottomPadding: {
    height: spacing['7xl'],
  },
});
