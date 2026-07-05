import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { borderRadius, colors, spacing, textStyles } from '@/constants/theme';

interface PlaceholderScreenProps {
  kanjiGlyph: string;
  title: string;
  subtitle: string;
}

/** Temporary tab stub for the Dokodo scaffold — replaced phase by phase. */
export default function PlaceholderScreen({ kanjiGlyph, title, subtitle }: PlaceholderScreenProps) {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.card}>
        <Text style={styles.kanji}>{kanjiGlyph}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.card,
    paddingVertical: spacing['4xl'],
    paddingHorizontal: spacing['3xl'],
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing['2xl'],
  },
  kanji: {
    fontSize: 64,
    color: colors.primary,
    opacity: 0.35,
  },
  title: {
    ...textStyles.h3,
  },
  subtitle: {
    ...textStyles.bodySmall,
    textAlign: 'center',
  },
});
