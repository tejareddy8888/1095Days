import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTimelineStore } from '@/stores/timelineStore';
import { colors, textStyles, borderRadius, spacing, typography } from '@/constants/theme';
import { Protocol, BlockType } from '@/types';

interface Props {
  date: string; // 'YYYY-MM-DD'
}

const DEFAULT_PROTOCOLS: {
  name: string;
  description: string;
  blocks: { startMin: number; endMin: number; label: string; type: BlockType }[];
}[] = [
  {
    name: 'Morning Routine',
    description: 'Early wake-up with movement and nutrition',
    blocks: [
      { startMin: 360, endMin: 420, label: 'Wake + Move', type: 'train' },
      { startMin: 420, endMin: 450, label: 'Fuel', type: 'fuel' },
    ],
  },
  {
    name: 'Evening Wind-down',
    description: 'Reflection and rest before sleep',
    blocks: [
      { startMin: 1260, endMin: 1290, label: 'Reflect', type: 'rest' },
      { startMin: 1290, endMin: 1320, label: 'Wind Down', type: 'rest' },
    ],
  },
];

export const ProtocolApplier: React.FC<Props> = React.memo(({ date }) => {
  const protocols = useTimelineStore((s) => s.protocols);
  const createBlock = useTimelineStore((s) => s.createBlock);
  const createProtocol = useTimelineStore((s) => s.createProtocol);
  const [sheetVisible, setSheetVisible] = useState(false);

  const handleApplyProtocol = useCallback(
    (protocol: Protocol) => {
      for (const block of protocol.blocks) {
        createBlock(date, block.startMin, block.endMin, block.label, block.type);
      }
      setSheetVisible(false);
    },
    [date, createBlock],
  );

  const handleSeedDefaults = useCallback(() => {
    for (const proto of DEFAULT_PROTOCOLS) {
      createProtocol(proto.name, proto.description, proto.blocks);
    }
  }, [createProtocol]);

  const renderProtocolItem = useCallback(
    ({ item }: { item: Protocol }) => {
      const blockSummary = item.blocks
        .map((b) => b.label)
        .join(' → ');

      return (
        <Pressable
          style={({ pressed }) => [
            styles.protocolItem,
            pressed && styles.protocolItemPressed,
          ]}
          onPress={() => handleApplyProtocol(item)}
        >
          <View style={styles.protocolItemHeader}>
            <Ionicons name="calendar-outline" size={18} color={colors.primary} />
            <Text style={styles.protocolItemName} numberOfLines={1}>
              {item.name}
            </Text>
          </View>
          {item.description ? (
            <Text style={styles.protocolItemDesc} numberOfLines={1}>
              {item.description}
            </Text>
          ) : null}
          <Text style={styles.protocolItemBlocks} numberOfLines={1}>
            {item.blocks.length} block{item.blocks.length !== 1 ? 's' : ''} · {blockSummary}
          </Text>
        </Pressable>
      );
    },
    [handleApplyProtocol],
  );

  // No protocols — show seed button
  if (protocols.length === 0) {
    return (
      <Pressable
        style={({ pressed }) => [
          styles.seedButton,
          pressed && styles.seedButtonPressed,
        ]}
        onPress={handleSeedDefaults}
      >
        <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
        <Text style={styles.seedButtonText}>Add Default Protocols</Text>
      </Pressable>
    );
  }

  return (
    <View>
      <Pressable
        style={({ pressed }) => [
          styles.applyButton,
          pressed && styles.applyButtonPressed,
        ]}
        onPress={() => setSheetVisible(true)}
      >
        <Ionicons name="layers-outline" size={18} color={colors.primary} />
        <Text style={styles.applyButtonText}>Apply Protocol</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textTertiary} />
      </Pressable>

      <Modal
        visible={sheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setSheetVisible(false)}>
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Choose Protocol</Text>
            <Text style={styles.sheetSubtitle}>
              Blocks will be added to {date}
            </Text>

            <FlatList
              data={protocols}
              keyExtractor={(item) => item.id}
              renderItem={renderProtocolItem}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              contentContainerStyle={styles.sheetList}
              showsVerticalScrollIndicator={false}
            />

            <Pressable
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.cancelButtonPressed,
              ]}
              onPress={() => setSheetVisible(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  // Seed-defaults button (empty state)
  seedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  seedButtonPressed: {
    opacity: 0.7,
  },
  seedButtonText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.md,
    color: colors.primary,
  },

  // Apply protocol trigger button
  applyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  applyButtonPressed: {
    opacity: 0.7,
  },
  applyButtonText: {
    flex: 1,
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.md,
    color: colors.textPrimary,
  },

  // Sheet overlay & container
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.backgroundTertiary,
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing['3xl'],
    maxHeight: '60%',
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
    marginBottom: spacing.xs,
  },
  sheetSubtitle: {
    ...textStyles.bodySmall,
    marginBottom: spacing.lg,
  },
  sheetList: {
    paddingBottom: spacing.md,
  },

  // Protocol list item
  protocolItem: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  protocolItemPressed: {
    opacity: 0.7,
  },
  protocolItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  protocolItemName: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.lg,
    color: colors.textPrimary,
    flex: 1,
  },
  protocolItemDesc: {
    ...textStyles.bodySmall,
    marginBottom: spacing.xs,
  },
  protocolItemBlocks: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
  },

  separator: {
    height: spacing.sm,
  },

  // Cancel button
  cancelButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.backgroundSecondary,
  },
  cancelButtonPressed: {
    opacity: 0.7,
  },
  cancelButtonText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.md,
    color: colors.textSecondary,
  },
});

ProtocolApplier.displayName = 'ProtocolApplier';

