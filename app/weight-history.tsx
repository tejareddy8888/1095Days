import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWeightStore } from '@/stores/weightStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { WeightLog } from '@/types';

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export default function WeightHistoryScreen() {
  const { weightHistory, removeWeightLog } = useWeightStore();
  const { userProfile } = useSettingsStore();

  const handleDelete = (log: WeightLog) => {
    const confirmDelete = () => removeWeightLog(log.id);

    if (Platform.OS === 'web') {
      if (window.confirm(`Delete weight log for ${formatDate(log.date)}?`)) {
        confirmDelete();
      }
    } else {
      Alert.alert(
        'Delete Log',
        `Are you sure you want to delete the weight log from ${formatDate(log.date)}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: confirmDelete },
        ]
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={colors.primary} />
        </Pressable>
        <Text style={styles.title}>Weight History</Text>
        <View style={{ width: 40 }} /> {/* Spacer */}
      </View>

      {weightHistory.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="scale-outline" size={64} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No weight logs found</Text>
          <Text style={styles.emptySubtext}>Start logging your weight from the dashboard.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.list}>
            {weightHistory.map((log) => (
              <View key={log.id} style={styles.logCard}>
                <View>
                  <Text style={styles.logDate}>{formatDate(log.date)}</Text>
                  <Text style={styles.logWeight}>
                    {log.weight} {log.unit}
                  </Text>
                </View>
                <Pressable onPress={() => handleDelete(log)} style={styles.deleteButton}>
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </Pressable>
              </View>
            ))}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
  },
  title: {
    ...textStyles.h3,
    color: colors.textPrimary,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['5xl'],
  },
  list: {
    gap: spacing.md,
  },
  logCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  logDate: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    marginBottom: 4,
  },
  logWeight: {
    ...textStyles.h4,
    color: colors.textPrimary,
  },
  deleteButton: {
    padding: spacing.sm,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing['5xl'],
  },
  emptyText: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
  },
});
