import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors, spacing, borderRadius, textStyles, typography } from '@/constants/theme';

type BadgeVariant = 'primary' | 'success' | 'warning' | 'error' | 'neutral' | 'info';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  text: string;
  variant?: BadgeVariant;
  size?: BadgeSize;
  style?: ViewStyle;
}

const variantColors: Record<BadgeVariant, { bg: string; text: string }> = {
  primary: { bg: colors.primaryMuted, text: colors.primary },
  success: { bg: colors.successMuted, text: colors.success },
  warning: { bg: colors.warningMuted, text: colors.warning },
  error: { bg: colors.errorMuted, text: colors.error },
  neutral: { bg: colors.backgroundTertiary, text: colors.textSecondary },
  info: { bg: colors.infoMuted, text: colors.info },
};

export function Badge({ text, variant = 'primary', size = 'sm', style }: BadgeProps) {
  const v = variantColors[variant];

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: v.bg,
          paddingVertical: size === 'sm' ? spacing.xxs : spacing.xs,
          paddingHorizontal: size === 'sm' ? spacing.sm : spacing.md,
        },
        style,
      ]}
    >
      <Text
        style={[
          size === 'sm' ? styles.textSm : styles.textMd,
          { color: v.text },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
  },
  textSm: {
    fontFamily: typography.fontFamily.bold,
    fontSize: textStyles.labelSmall.fontSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textMd: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: textStyles.bodySmall.fontSize,
    fontWeight: '600',
  },
});
