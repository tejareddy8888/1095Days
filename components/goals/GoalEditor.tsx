import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGoalStore } from '@/stores/goalStore';
import { useIdentityStore } from '@/stores/identityStore';
import theme from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { Goal, GoalScope } from '@/types';

interface Props {
  goalId?: string;
  onClose: () => void;
  visible?: boolean;
}

const GoalEditorInner = ({ goalId, onClose, visible = true }: Props) => {
  const goal = useGoalStore((state) => state.goals.find((g) => g.id === goalId));
  const createGoal = useGoalStore((state) => state.createGoal);
  const updateGoal = useGoalStore((state) => state.updateGoal);
  const pillars = useIdentityStore((state) => state.northStar?.pillars) ?? [];

  const [title, setTitle] = useState('');
  const [scope, setScope] = useState<GoalScope>('monthly');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [pillarId, setPillarId] = useState<string | undefined>(undefined);
  
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (goal) {
      setTitle(goal.title);
      setScope(goal.scope);
      setPeriodStart(goal.periodStart);
      setPeriodEnd(goal.periodEnd);
      setPillarId(goal.pillarId);
    } else {
      setTitle('');
      setScope('daily');
      
      // Simple default dates for now
      const now = new Date();
      const startStr = now.toISOString().split('T')[0];
      
      // Default end date +30 days for monthly
      const end = new Date(now);
      end.setDate(now.getDate() + 30);
      const endStr = end.toISOString().split('T')[0];
      
      setPeriodStart(startStr);
      setPeriodEnd(endStr);
      setPillarId(undefined);
    }
  }, [goalId]);

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert('Missing Info', 'Goal title is required.');
      return;
    }
    if (!periodStart.trim() || !periodEnd.trim()) {
      Alert.alert('Missing Info', 'Period dates are required.');
      return;
    }
    
    // Basic date format validation
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(periodStart.trim()) || 
      !/^\d{4}-\d{2}-\d{2}$/.test(periodEnd.trim()) ||
      isNaN(Date.parse(periodStart.trim())) ||
      isNaN(Date.parse(periodEnd.trim()))
    ) {
      Alert.alert('Invalid Format', 'Please use a valid YYYY-MM-DD date.');
      return;
    }

    if (!goalId) {
      createGoal(
        title.trim(),
        scope,
        periodStart.trim(),
        periodEnd.trim(),
        pillarId
      );
    } else {
      updateGoal(goalId, {
        title: title.trim(),
        scope,
        periodStart: periodStart.trim(),
        periodEnd: periodEnd.trim(),
        pillarId,
      });
    }

    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView 
        style={styles.overlay} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{goalId ? 'Edit Goal' : 'New Goal'}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.content}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Lose 2kg, Read 4 books"
              placeholderTextColor={theme.colors.textTertiary}
            />

            <Text style={styles.label}>Scope</Text>
            <View style={styles.scopeContainer}>
              <TouchableOpacity
                style={[styles.scopeBtn, scope === 'daily' && styles.scopeBtnActive]}
                onPress={() => setScope('daily')}
              >
                <Text style={[styles.scopeText, scope === 'daily' && styles.scopeTextActive]}>Daily</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.scopeBtn, scope === 'weekly' && styles.scopeBtnActive]}
                onPress={() => setScope('weekly')}
              >
                <Text style={[styles.scopeText, scope === 'weekly' && styles.scopeTextActive]}>Weekly</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.scopeBtn, scope === 'monthly' && styles.scopeBtnActive]}
                onPress={() => setScope('monthly')}
              >
                <Text style={[styles.scopeText, scope === 'monthly' && styles.scopeTextActive]}>Monthly</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Period Start (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={periodStart}
              onChangeText={setPeriodStart}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.colors.textTertiary}
            />

            <Text style={styles.label}>Period End (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={periodEnd}
              onChangeText={setPeriodEnd}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.colors.textTertiary}
            />

            {pillars.length > 0 && (
              <>
                <Text style={styles.label}>Related Pillar</Text>
                <View style={styles.pillarContainer}>
                  <TouchableOpacity
                    style={[styles.pillarBtn, !pillarId && styles.pillarBtnActive]}
                    onPress={() => setPillarId(undefined)}
                  >
                    <Text style={[styles.pillarText, !pillarId && styles.pillarTextActive]}>None</Text>
                  </TouchableOpacity>
                  {pillars.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.pillarBtn, pillarId === p.id && styles.pillarBtnActive]}
                      onPress={() => setPillarId(p.id)}
                    >
                      <Text style={[styles.pillarText, pillarId === p.id && styles.pillarTextActive]}>{p.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: bottom > 0 ? bottom : theme.spacing.lg }]}>
            <Button 
              title={goalId ? "Update Goal" : "Create Goal"} 
              onPress={handleSave} 
              variant="primary"
              fullWidth
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export const GoalEditor = React.memo(GoalEditorInner);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay,
  },
  sheet: {
    backgroundColor: theme.colors.backgroundSecondary,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    maxHeight: '85%',
    zIndex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  title: {
    ...theme.textStyles.h3,
  },
  closeBtn: {
    padding: theme.spacing.xs,
  },
  content: {
    padding: theme.spacing.lg,
  },
  label: {
    ...theme.textStyles.label,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.backgroundTertiary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.lg,
  },
  scopeContainer: {
    flexDirection: 'row',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  scopeBtn: {
    flex: 1,
    backgroundColor: theme.colors.backgroundTertiary,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  scopeBtnActive: {
    backgroundColor: theme.colors.primaryMuted,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  scopeText: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
  },
  scopeTextActive: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
  pillarContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  pillarBtn: {
    backgroundColor: theme.colors.backgroundTertiary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
  },
  pillarBtnActive: {
    backgroundColor: theme.colors.infoMuted,
    borderWidth: 1,
    borderColor: theme.colors.info,
  },
  pillarText: {
    ...theme.textStyles.bodySmall,
    color: theme.colors.textSecondary,
  },
  pillarTextActive: {
    color: theme.colors.info,
    fontWeight: '600',
  },
  footer: {
    padding: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
});
