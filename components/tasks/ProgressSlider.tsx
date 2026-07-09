import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, runOnJS } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import theme from '@/constants/theme';

interface Props {
  progress: number;
  onChange: (pct: number) => void;
}

const SLIDER_WIDTH = 240;

export const ProgressSlider: React.FC<Props> = ({ progress, onChange }) => {
  const handleMinus = () => {
    onChange(Math.max(0, progress - 5));
  };

  const handlePlus = () => {
    onChange(Math.min(100, progress + 5));
  };

  const pan = Gesture.Pan()
    .onStart((e) => {
      const pct = Math.max(0, Math.min(100, Math.round((e.x / SLIDER_WIDTH) * 100 / 5) * 5));
      runOnJS(onChange)(pct);
    })
    .onUpdate((e) => {
      const pct = Math.max(0, Math.min(100, Math.round((e.x / SLIDER_WIDTH) * 100 / 5) * 5));
      runOnJS(onChange)(pct);
    });

  const progressStyle = useAnimatedStyle(() => {
    return {
      width: `${progress}%`,
    };
  });

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Progress: {progress}%</Text>
      
      <GestureHandlerRootView>
        <View style={styles.sliderRow} accessibilityRole="adjustable" accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') handlePlus();
          if (e.nativeEvent.actionName === 'decrement') handleMinus();
        }}>
          <TouchableOpacity onPress={handleMinus} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }} style={styles.stepBtn}>
            <Ionicons name="remove" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>

          <GestureDetector gesture={pan}>
            <View style={styles.trackContainer}>
              <View style={styles.trackBackground} />
              <Animated.View style={[styles.trackFill, progressStyle]} />
            </View>
          </GestureDetector>

          <TouchableOpacity onPress={handlePlus} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }} style={styles.stepBtn}>
            <Ionicons name="add" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </GestureHandlerRootView>

      <View style={styles.presetsRow}>
        {[25, 50, 75].map((pct) => (
          <TouchableOpacity 
            key={pct}
            style={styles.presetChip}
            onPress={() => onChange(pct)}
            hitSlop={{ top: 10, bottom: 10, left: 5, right: 5 }}
          >
            <Text style={styles.presetText}>{pct}%</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  label: {
    ...theme.textStyles.label,
    marginBottom: theme.spacing.md,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  stepBtn: {
    backgroundColor: theme.colors.backgroundTertiary,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  trackContainer: {
    width: SLIDER_WIDTH,
    height: 32,
    justifyContent: 'center',
  },
  trackBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.border,
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.live || theme.colors.primary,
  },
  presetsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  presetChip: {
    backgroundColor: theme.colors.backgroundTertiary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  presetText: {
    ...theme.textStyles.bodySmall,
    fontWeight: '600',
  },
});
