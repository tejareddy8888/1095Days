import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import theme from '@/constants/theme';
import { useTaskStore } from '@/stores/taskStore';
import { ProgressSlider } from './ProgressSlider';

interface Props {
  taskId: string | null;
  visible: boolean;
  onClose: () => void;
}

export const ProgressSheet: React.FC<Props> = ({ taskId, visible, onClose }) => {
  const task = useTaskStore((state) => state.tasks).find((t) => t.id === taskId);
  const setTaskProgress = useTaskStore((state) => state.setTaskProgress);
  const { bottom } = useSafeAreaInsets();
  
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (visible && task) {
      if (task.status === 'done') setProgress(100);
      else setProgress(task.progressPct || 0);
    }
  }, [visible, task]);

  const commitProgress = (pct: number) => {
    if (taskId) {
      setTaskProgress(taskId, pct);
    }
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Update Progress</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.content}>
            <View style={styles.buttonRow}>
              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => commitProgress(100)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} style={styles.btnIcon} />
                <Text style={styles.actionText}>Finished</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionButton} 
                onPress={() => commitProgress(0)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close-circle" size={20} color={theme.colors.warning} style={styles.btnIcon} />
                <Text style={styles.actionText}>Unfinished</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            <ProgressSlider progress={progress} onChange={setProgress} />

            <TouchableOpacity 
              style={[styles.saveBtn, { marginBottom: bottom > 0 ? bottom : theme.spacing.lg }]}
              onPress={() => commitProgress(progress)}
            >
              <Text style={styles.saveText}>Save Progress</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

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
  content: {
    padding: theme.spacing.lg,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.backgroundTertiary,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  btnIcon: {
    marginRight: theme.spacing.xs,
  },
  actionText: {
    ...theme.textStyles.body,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.borderLight,
    marginBottom: theme.spacing.lg,
  },
  saveBtn: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
  },
  saveText: {
    ...theme.textStyles.body,
    color: theme.colors.white,
    fontWeight: 'bold',
  },
});
