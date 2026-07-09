import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTimelineStore } from '@/stores/timelineStore';
import { colors, textStyles, borderRadius, spacing, typography } from '@/constants/theme';
import { TimeBlock, BlockType } from '@/types';

interface Props {
  visible: boolean;
  date: string; // 'YYYY-MM-DD'
  /** Prefilled start minute for new blocks (ignored when editing). */
  initialStartMin: number;
  /** When set, the sheet edits this block instead of creating one. */
  block?: TimeBlock | null;
  onClose: () => void;
  /** Called after a successful save with the block's start minute. */
  onSaved?: (startMin: number) => void;
}

const BLOCK_TYPES: { type: BlockType; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; color: string }[] = [
  { type: 'deep', label: 'Deep', icon: 'flash', color: colors.info },
  { type: 'shallow', label: 'Shallow', icon: 'layers', color: colors.warning },
  { type: 'train', label: 'Train', icon: 'barbell', color: colors.primary },
  { type: 'fuel', label: 'Fuel', icon: 'restaurant', color: colors.success },
  { type: 'rest', label: 'Rest', icon: 'moon', color: colors.textSecondary },
];

const DURATIONS = [15, 30, 45, 60, 90, 120];

const formatTime = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

export const BlockEditorSheet: React.FC<Props> = ({ visible, date, initialStartMin, block, onClose, onSaved }) => {
  const createBlock = useTimelineStore((s) => s.createBlock);
  const updateBlock = useTimelineStore((s) => s.updateBlock);
  const deleteBlock = useTimelineStore((s) => s.deleteBlock);

  const [label, setLabel] = useState('');
  const [type, setType] = useState<BlockType>('shallow');
  const [startMin, setStartMin] = useState(initialStartMin);
  const [duration, setDuration] = useState(60);

  // Re-seed local state each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    if (block) {
      setLabel(block.label);
      setType(block.type);
      setStartMin(block.startMin);
      setDuration(block.endMin - block.startMin);
    } else {
      setLabel('');
      setType('shallow');
      setStartMin(initialStartMin);
      setDuration(60);
    }
  }, [visible, block, initialStartMin]);

  const shiftStart = (delta: number) => {
    setStartMin((prev) => Math.max(0, Math.min(24 * 60 - 15, prev + delta)));
  };

  const canSave = label.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    const endMin = Math.min(24 * 60, startMin + duration);
    if (block) {
      updateBlock(block.id, { label: label.trim(), type, startMin, endMin });
    } else {
      createBlock(date, startMin, endMin, label.trim(), type);
    }
    onSaved?.(startMin);
    onClose();
  };

  const handleDelete = () => {
    if (block) deleteBlock(block.id);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.overlay} onPress={onClose}>
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{block ? 'Edit Block' : 'New Block'}</Text>

            {/* Title */}
            <TextInput
              style={styles.titleInput}
              placeholder="What will you do?"
              placeholderTextColor={colors.textTertiary}
              value={label}
              onChangeText={setLabel}
              autoFocus={!block}
              returnKeyType="done"
              maxLength={60}
            />

            {/* Type chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeRow}>
              {BLOCK_TYPES.map((t) => {
                const selected = t.type === type;
                return (
                  <Pressable
                    key={t.type}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.label} block type`}
                    onPress={() => setType(t.type)}
                    style={[styles.typeChip, selected && { borderColor: t.color, backgroundColor: colors.backgroundSecondary }]}
                  >
                    <Ionicons name={t.icon} size={14} color={selected ? t.color : colors.textTertiary} />
                    <Text style={[styles.typeChipText, selected && { color: t.color }]}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Start time stepper */}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Starts</Text>
              <View style={styles.stepper}>
                <Pressable accessibilityLabel="Earlier" onPress={() => shiftStart(-15)} style={styles.stepBtn} hitSlop={8}>
                  <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
                </Pressable>
                <Text style={styles.timeText}>{formatTime(startMin)}</Text>
                <Pressable accessibilityLabel="Later" onPress={() => shiftStart(15)} style={styles.stepBtn} hitSlop={8}>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>

            {/* Duration chips */}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Duration</Text>
              <View style={styles.durationRow}>
                {DURATIONS.map((d) => {
                  const selected = d === duration;
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="button"
                      accessibilityLabel={`${d} minutes`}
                      onPress={() => setDuration(d)}
                      style={[styles.durationChip, selected && styles.durationChipSelected]}
                    >
                      <Text style={[styles.durationText, selected && styles.durationTextSelected]}>
                        {d < 60 ? `${d}m` : `${d / 60}h${d % 60 ? '30' : ''}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Text style={styles.summaryText}>
              {formatTime(startMin)} – {formatTime(Math.min(24 * 60, startMin + duration))} on {date}
            </Text>

            {/* CTA */}
            <Pressable
              accessibilityRole="button"
              disabled={!canSave}
              onPress={handleSave}
              style={({ pressed }) => [styles.cta, !canSave && styles.ctaDisabled, pressed && canSave && styles.ctaPressed]}
            >
              <Text style={styles.ctaText}>{block ? 'Save Changes' : 'Add to Timeline'}</Text>
            </Pressable>

            {block ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleDelete}
                style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="trash-outline" size={16} color={colors.error} />
                <Text style={styles.deleteText}>Delete Block</Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.backgroundTertiary,
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing['3xl'],
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: borderRadius.full,
    backgroundColor: colors.borderLight,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    ...textStyles.h4,
    marginBottom: spacing.lg,
  },
  titleInput: {
    ...textStyles.body,
    color: colors.textPrimary,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 48,
    marginBottom: spacing.lg,
  },
  typeRow: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  typeChipText: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  rowLabel: {
    ...textStyles.label,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.lg,
    color: colors.textPrimary,
    minWidth: 64,
    textAlign: 'center',
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  durationChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  durationChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  durationText: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  durationTextSelected: {
    color: colors.primary,
  },
  summaryText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  cta: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  ctaPressed: {
    opacity: 0.85,
  },
  ctaDisabled: {
    opacity: 0.4,
  },
  ctaText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.md,
    color: colors.textInverse,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  deleteText: {
    ...textStyles.labelSmall,
    color: colors.error,
  },
});

BlockEditorSheet.displayName = 'BlockEditorSheet';
