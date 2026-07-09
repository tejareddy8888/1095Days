import React, { useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useTimelineStore } from '@/stores/timelineStore';
import { useTaskStore } from '@/stores/taskStore';
import { useUIStore } from '@/stores/uiStore';
import { colors, textStyles, borderRadius, spacing, typography } from '@/constants/theme';
import { TimeBlock } from '@/types';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  date: string;
}

const HOUR_HEIGHT = 60;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export const TimeBlockTimeline: React.FC<Props> = React.memo(({ date }) => {
  // Select stable reference; deriving inside the selector returns a new array
  // every snapshot and causes an infinite re-render loop.
  const allBlocks = useTimelineStore((s) => s.blocks);
  const blocks = useMemo(() => allBlocks.filter((b) => b.date === date), [allBlocks, date]);
  const updateBlock = useTimelineStore((s) => s.updateBlock);
  const tasks = useTaskStore((s) => s.tasks);
  const { selectedTaskIdForTimeline, setSelectedTaskIdForTimeline } = useUIStore();

  const handleBlockPress = useCallback((block: TimeBlock) => {
    if (selectedTaskIdForTimeline) {
      if (!block.taskIds.includes(selectedTaskIdForTimeline)) {
        updateBlock(block.id, { taskIds: [...block.taskIds, selectedTaskIdForTimeline] });
      }
      setSelectedTaskIdForTimeline(null);
      return;
    }

    if (block.type === 'deep') {
      router.push({ pathname: '/deep-work', params: { blockId: block.id } });
    }
  }, [selectedTaskIdForTimeline, updateBlock, setSelectedTaskIdForTimeline]);

  // If there are no blocks, we can just show a placeholder or let them be created
  // The brief doesn't specify how to create blocks here, maybe they are created elsewhere or we just show the timeline grid.

  return (
    <View style={styles.container}>
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ height: 24 * HOUR_HEIGHT }}
      >
        {/* Render background lines for hours */}
        {HOURS.map((hour) => (
          <View key={hour} style={[styles.hourLineContainer, { top: hour * HOUR_HEIGHT }]}>
            <Text style={styles.hourText}>
              {hour.toString().padStart(2, '0')}:00
            </Text>
            <View style={styles.hourLine} />
          </View>
        ))}

        {/* Render Blocks */}
        {blocks.map((block) => {
          const top = (block.startMin / 60) * HOUR_HEIGHT;
          const height = ((block.endMin - block.startMin) / 60) * HOUR_HEIGHT;

          // Resolve tasks
          const blockTasks = block.taskIds
            .map(id => tasks.find(t => t.id === id))
            .filter(Boolean);

          return (
            <Pressable
              key={block.id}
              onPress={() => handleBlockPress(block)}
              style={[
                styles.block,
                { top, height },
                block.type === 'deep' && styles.blockTypeDeep,
                block.type === 'shallow' && styles.blockTypeShallow,
                block.type === 'rest' && styles.blockTypeRest,
                block.type === 'fuel' && styles.blockTypeFuel,
                block.type === 'train' && styles.blockTypeTrain,
              ]}
            >
              <Text style={styles.blockLabel}>{block.label}</Text>
              {blockTasks.map((t, idx) => (
                <View key={t?.id || idx} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                  <Text style={styles.blockTask} numberOfLines={1}>
                    • {t?.title}
                  </Text>
                  {t?.goalId && <Ionicons name="flag" size={10} color={colors.primary} style={{ marginLeft: 4 }} />}
                </View>
              ))}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
    height: 350, // Fixed height to scroll within
  },
  hourLineContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  hourText: {
    fontFamily: typography.fontFamily.mono,
    fontSize: 10,
    color: colors.textTertiary,
    width: 40,
  },
  hourLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  block: {
    position: 'absolute',
    left: 50,
    right: spacing.sm,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.sm,
    padding: spacing.xs,
    borderLeftWidth: 3,
    borderColor: colors.borderLight,
    overflow: 'hidden',
  },
  blockLabel: {
    ...textStyles.labelSmall,
    color: colors.textPrimary,
  },
  blockTask: {
    ...textStyles.bodySmall,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  blockTypeDeep: { borderColor: colors.info },
  blockTypeShallow: { borderColor: colors.warning },
  blockTypeRest: { borderColor: colors.textSecondary },
  blockTypeFuel: { borderColor: colors.success },
  blockTypeTrain: { borderColor: colors.primary },
});

TimeBlockTimeline.displayName = 'TimeBlockTimeline';

