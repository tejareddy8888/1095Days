import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import { useCaptureStore } from '@/stores/captureStore';
import theme from '@/constants/theme';
import { CaptureItem } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { TaskDetailSheet } from './TaskDetailSheet';

const InboxListInner = () => {
  const allCaptures = useCaptureStore((state) => state.captures);
  const captures = allCaptures.filter((c) => !c.processed);
  const [selectedCapture, setSelectedCapture] = useState<CaptureItem | null>(null);

  if (captures.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Inbox ({captures.length})</Text>
      <FlatList
        data={captures}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.item} onPress={() => setSelectedCapture(item)}>
            <View style={styles.circle} />
            <Text style={styles.itemText} numberOfLines={1}>{item.text}</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        )}
        scrollEnabled={false}
      />
      <TaskDetailSheet 
        capture={selectedCapture || undefined} 
        visible={!!selectedCapture}
        onClose={() => setSelectedCapture(null)} 
      />
    </View>
  );
};

export const InboxList = React.memo(InboxListInner);

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.xl,
  },
  header: {
    ...theme.textStyles.label,
    marginBottom: theme.spacing.md,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.backgroundSecondary,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.sm,
  },
  circle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    marginRight: theme.spacing.md,
  },
  itemText: {
    flex: 1,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
});
