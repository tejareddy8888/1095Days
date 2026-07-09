import React, { Suspense } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, kanji, spacing, textStyles, typography, borderRadius } from '@/constants/theme';
import { useJournalStore } from '@/stores/journalStore';

const JournalComposer = React.lazy(() =>
  import('@/components/journal/JournalComposer').then((m) => ({ default: m.JournalComposer })),
);
const JournalHistory = React.lazy(() =>
  import('@/components/journal/JournalHistory').then((m) => ({ default: m.JournalHistory })),
);
const EndOfDayReview = React.lazy(() =>
  import('@/components/reflect/EndOfDayReview').then((m) => ({ default: m.EndOfDayReview })),
);

/** Reflect tab — evening reflection entry flow + shadow journal history. */
export default function ReflectScreen() {
  const hydrated = useJournalStore((s) => s.hydrated);

  if (!hydrated) {
    return <SafeAreaView style={styles.container} edges={['top']} />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <View style={styles.header}>
          <Text style={styles.title}>Reflect</Text>
          <Text style={styles.titleKanji}>{kanji.reflect}</Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.governanceButton, pressed && styles.governanceButtonPressed]}
          onPress={() => router.push('/governance')}
          testID="weekly-governance-button"
        >
          <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          <Text style={styles.governanceButtonText}>Weekly Governance</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
        </Pressable>

        <Suspense fallback={<View style={{ height: 200 }} />}>
          <EndOfDayReview />
        </Suspense>

        <Suspense fallback={<View style={{ height: 260 }} />}>
          <JournalComposer />
        </Suspense>

        <Suspense fallback={null}>
          <JournalHistory />
        </Suspense>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing['7xl'],
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    ...textStyles.h2,
  },
  titleKanji: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.lg,
    color: colors.primary,
    letterSpacing: 2,
    marginTop: spacing.xxs,
  },
  governanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  governanceButtonPressed: {
    opacity: 0.7,
  },
  governanceButtonText: {
    flex: 1,
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.md,
    color: colors.textPrimary,
  },
});
