import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';
import { Button, Input } from '@/components/ui';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function OnboardingScreen() {
  const { userProfile, updateProfile, setOnboarded } = useSettingsStore();
  const [step, setStep] = useState(0);

  // Form State
  const [name, setName] = useState(userProfile.name || '');
  const [age, setAge] = useState(userProfile.age?.toString() || '');
  const [weight, setWeight] = useState(userProfile.weight?.toString() || '');
  const [gender, setGender] = useState(userProfile.gender || 'male');

  const nextStep = () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      finishOnboarding();
    }
  };

  const prevStep = () => {
    if (step > 0) setStep(step - 1);
  };

  const finishOnboarding = () => {
    updateProfile({
      name,
      age: parseInt(age) || undefined,
      weight: parseFloat(weight) || undefined,
      gender: gender as any,
    });
    setOnboarded(true);
    router.replace('/(tabs)');
  };

  const renderStep0 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.iconCircle}>
        <Ionicons name="heart" size={60} color={colors.live} />
      </View>
      <Text style={styles.welcomeTitle}>Dokodo</Text>
      <Text style={styles.welcomeSub}>Three years. One heartbeat at a time. A Polar H10 training log that lives entirely on your phone.</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.label}>What&apos;s your name?</Text>
        <Input
          placeholder="Enter your name"
          value={name}
          onChangeText={setName}
          autoFocus
        />
      </View>
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Let&apos;s get to know you</Text>
      <Text style={styles.stepSub}>This helps us calculate calories and HR zones accurately.</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Your Age</Text>
        <Input
          placeholder="e.g. 25"
          value={age}
          onChangeText={setAge}
          keyboardType="number-pad"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Weight ({userProfile.weightUnit})</Text>
        <Input
          placeholder="e.g. 75"
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
        />
      </View>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Gender</Text>
      <Text style={styles.stepSub}>Gender is used in physiological formulas for calorie estimation.</Text>
      
      <View style={styles.genderGrid}>
        {(['male', 'female', 'other'] as const).map((g) => (
          <Pressable
            key={g}
            testID={`gender-select-${g}`}
            style={[styles.genderCard, gender === g && styles.genderCardActive]}
            onPress={() => setGender(g)}
          >
            <Ionicons 
              name={g === 'male' ? 'male' : g === 'female' ? 'female' : 'person'} 
              size={32} 
              color={gender === g ? colors.primary : colors.textTertiary} 
            />
            <Text style={[styles.genderLabel, gender === g && styles.genderLabelActive]}>
              {g.charAt(0).toUpperCase() + g.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.iconCircle}>
        <Ionicons name="bluetooth" size={60} color={colors.primary} />
      </View>
      <Text style={styles.stepTitle}>Connect your Polar H10</Text>
      <Text style={styles.stepSub}>
        You can pair your heart rate monitor now or later in settings.
      </Text>
      
      <View style={styles.featureList}>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Live HR zones while training</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Precise calorie estimation</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Detailed HR recovery charts</Text>
        </View>
      </View>
    </View>
  );

  const steps = [renderStep0, renderStep1, renderStep2, renderStep3];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.progressContainer}>
        {steps.map((_, i) => (
          <View 
            key={i} 
            style={[
              styles.progressDot, 
              i <= step ? styles.progressDotActive : styles.progressDotInactive
            ]} 
          />
        ))}
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {steps[step]()}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 && (
          <Button
            title="Back"
            variant="ghost"
            onPress={prevStep}
            style={styles.backButton}
          />
        )}
        <Button
          title={step === steps.length - 1 ? "Let's Go!" : "Continue"}
          onPress={nextStep}
          style={styles.nextButton}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  progressDot: {
    height: 4,
    width: 40,
    borderRadius: 2,
  },
  progressDotActive: {
    backgroundColor: colors.primary,
  },
  progressDotInactive: {
    backgroundColor: colors.backgroundTertiary,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.xl,
  },
  stepContainer: {
    flex: 1,
    alignItems: 'center',
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing['3xl'],
  },
  welcomeTitle: {
    ...textStyles.h1,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  welcomeSub: {
    ...textStyles.body,
    textAlign: 'center',
    color: colors.textSecondary,
    marginBottom: spacing['5xl'],
  },
  stepTitle: {
    ...textStyles.h2,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  stepSub: {
    ...textStyles.body,
    textAlign: 'center',
    color: colors.textSecondary,
    marginBottom: spacing['4xl'],
  },
  inputGroup: {
    width: '100%',
    marginBottom: spacing.xl,
  },
  label: {
    ...textStyles.label,
    marginBottom: spacing.sm,
    color: colors.textSecondary,
  },
  genderGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  genderCard: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  genderCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '10',
  },
  genderLabel: {
    ...textStyles.label,
    marginTop: spacing.sm,
    color: colors.textTertiary,
  },
  genderLabelActive: {
    color: colors.primary,
  },
  featureList: {
    width: '100%',
    gap: spacing.lg,
    marginTop: spacing['2xl'],
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
  },
  featureText: {
    ...textStyles.body,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    padding: spacing['2xl'],
    paddingBottom: spacing['4xl'],
    gap: spacing.md,
  },
  backButton: {
    flex: 1,
  },
  nextButton: {
    flex: 2,
  },
});
