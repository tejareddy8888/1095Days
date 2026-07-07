import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, kanji, spacing, textStyles, typography, borderRadius } from '@/constants/theme';
const LazyGoalList = React.lazy(() => import('@/components/goals/GoalList').then(m => ({ default: m.GoalList })));
const LazyGoalEditor = React.lazy(() => import('@/components/goals/GoalEditor').then(m => ({ default: m.GoalEditor })));
import { useSettingsStore } from '@/stores/settingsStore';

export default function GoalsScreen() {
  const hydrated = useSettingsStore((s) => s.hydrated);
  
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | undefined>(undefined);

  if (!hydrated) {
    return <SafeAreaView style={styles.container} edges={['top']} />;
  }

  const handleOpenEditor = (goalId?: string) => {
    setEditingGoalId(goalId);
    setEditorVisible(true);
  };

  const handleCloseEditor = () => {
    setEditorVisible(false);
    setEditingGoalId(undefined);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.wordmark}>Goals</Text>
          <Text style={styles.wordmarkKanji}>{kanji.execute}</Text>
        </View>
        <TouchableOpacity 
          style={styles.addButton} 
          onPress={() => handleOpenEditor()}
        >
          <Ionicons name="add" size={24} color={colors.white} />
        </TouchableOpacity>
      </View>

      <React.Suspense fallback={<View style={{ flex: 1 }} />}>
        <LazyGoalList onEditGoal={handleOpenEditor} />
      </React.Suspense>

      {editorVisible && (
        <React.Suspense fallback={null}>
          <LazyGoalEditor 
            visible={editorVisible} 
            goalId={editingGoalId} 
            onClose={handleCloseEditor} 
          />
        </React.Suspense>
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
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  wordmark: {
    ...textStyles.h2,
  },
  wordmarkKanji: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.lg,
    color: colors.primary,
    letterSpacing: 2,
    marginTop: spacing.xxs,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
