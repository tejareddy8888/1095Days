import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';
import { Button } from '@/components/ui';

interface PlateCalculatorModalProps {
  visible: boolean;
  onClose: () => void;
  initialWeight?: number;
}

const METRIC_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const IMPERIAL_PLATES = [45, 35, 25, 10, 5, 2.5];

export default function PlateCalculatorModal({ visible, onClose, initialWeight }: PlateCalculatorModalProps) {
  const { userProfile } = useSettingsStore();
  const [targetWeight, setTargetWeight] = useState<string>(initialWeight?.toString() || '');
  const [platesPerSide, setPlatesPerSide] = useState<{ plate: number; count: number }[]>([]);

  const weightUnit = userProfile.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const barWeight = userProfile.barWeight;
  const availablePlates = userProfile.weightUnit === 'lbs' ? IMPERIAL_PLATES : METRIC_PLATES;

  useEffect(() => {
    calculatePlates();
  }, [targetWeight, barWeight, userProfile.weightUnit]);

  const calculatePlates = () => {
    const total = parseFloat(targetWeight);
    if (isNaN(total) || total <= barWeight) {
      setPlatesPerSide([]);
      return;
    }

    let remainingPerSide = (total - barWeight) / 2;
    const result: { plate: number; count: number }[] = [];

    availablePlates.forEach((plate) => {
      const count = Math.floor(remainingPerSide / plate);
      if (count > 0) {
        result.push({ plate, count });
        remainingPerSide -= count * plate;
      }
    });

    setPlatesPerSide(result);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Plate Calculator</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.inputSection}>
            <Text style={styles.label}>Target Weight ({weightUnit})</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                value={targetWeight}
                onChangeText={setTargetWeight}
                placeholder="0"
                autoFocus
              />
              <Text style={styles.unitText}>{weightUnit}</Text>
            </View>
            <Text style={styles.barHint}>Includes {barWeight}{weightUnit} bar</Text>
          </View>

          <View style={styles.resultSection}>
            <Text style={styles.sectionTitle}>Plates Per Side</Text>
            {platesPerSide.length > 0 ? (
              <ScrollView contentContainerStyle={styles.platesList}>
                {platesPerSide.map((item, index) => (
                  <View key={index} style={styles.plateRow}>
                    <View style={[styles.plateIcon, { width: 40 + (item.plate * 0.5) }]}>
                      <Text style={styles.plateIconText}>{item.plate}</Text>
                    </View>
                    <Text style={styles.plateCount}>× {item.count}</Text>
                    <Text style={styles.plateLabel}>{weightUnit} plate</Text>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  {parseFloat(targetWeight) <= barWeight 
                    ? 'Weight is less than or equal to bar' 
                    : 'Enter weight to see plates'}
                </Text>
              </View>
            )}
          </View>

          <Button title="Done" onPress={onClose} style={styles.doneBtn} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  content: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...textStyles.h2,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  inputSection: {
    marginBottom: spacing['2xl'],
  },
  label: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    flex: 1,
    height: 50,
    ...textStyles.h3,
    color: colors.textPrimary,
  },
  unitText: {
    ...textStyles.body,
    color: colors.textTertiary,
    marginLeft: spacing.sm,
  },
  barHint: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  resultSection: {
    flex: 1,
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...textStyles.label,
    marginBottom: spacing.md,
  },
  platesList: {
    gap: spacing.sm,
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  plateIcon: {
    height: 40,
    backgroundColor: colors.primary,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  plateIconText: {
    ...textStyles.labelSmall,
    color: colors.textInverse,
    fontWeight: 'bold',
  },
  plateCount: {
    ...textStyles.h4,
    marginRight: spacing.sm,
  },
  plateLabel: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  doneBtn: {
    marginTop: spacing.md,
  },
});
