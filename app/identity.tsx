import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useIdentityStore } from '@/stores/identityStore';
import { colors, typography } from '@/constants/theme';

export default function IdentityScreen() {
  const { northStar, initializeNorthStar, updateStrategyStatement } = useIdentityStore();
  const [strategy, setStrategy] = useState('');

  useEffect(() => {
    if (!northStar) {
      initializeNorthStar();
    } else {
      setStrategy(northStar.strategyStatement);
    }
  }, [northStar?.horizonStartDate]);

  const handleStrategyBlur = () => {
    if (northStar && strategy !== northStar.strategyStatement) {
      updateStrategyStatement(strategy);
    }
  };

  if (!northStar) return null;

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysElapsed = Math.floor((Date.now() - northStar.horizonStartDate) / msPerDay);
  const daysRemaining = Math.max(0, northStar.horizonDays - daysElapsed);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Stack.Screen options={{ title: 'North Star', presentation: 'modal' }} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>North Star</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
          style={styles.closeBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={24} color={colors.textSecondary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>1095-Day Horizon</Text>
            <Text style={styles.countdown}>{daysRemaining} Days Remaining</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Strategy Statement</Text>
            <TextInput
              style={styles.input}
              multiline
              placeholder="What is your strategy?"
              placeholderTextColor={colors.textTertiary}
              value={strategy}
              onChangeText={setStrategy}
              onBlur={handleStrategyBlur}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Dokkōdō (21 Precepts)</Text>
            {northStar.codeOfConduct.map((precept) => (
              <View key={precept.id} style={styles.preceptRow}>
                <Text style={styles.preceptNumber}>{precept.order}.</Text>
                <Text style={styles.preceptText}>{precept.text}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  headerTitle: { fontFamily: typography.fontFamily.semibold, fontSize: 20, color: colors.textPrimary },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: 20, paddingBottom: 60 },
  section: { marginBottom: 30 },
  sectionTitle: { fontFamily: typography.fontFamily.semibold, fontSize: 18, color: colors.textPrimary, marginBottom: 10 },
  countdown: { fontFamily: typography.fontFamily.mono, fontSize: 32, color: colors.primary, textAlign: 'center', marginVertical: 20 },
  input: { backgroundColor: colors.backgroundSecondary, color: colors.textPrimary, padding: 15, borderRadius: 12, minHeight: 100, fontFamily: typography.fontFamily.regular, fontSize: 16 },
  preceptRow: { flexDirection: 'row', marginBottom: 12 },
  preceptNumber: { fontFamily: typography.fontFamily.mono, fontSize: 14, color: colors.textTertiary, width: 30 },
  preceptText: { flex: 1, fontFamily: typography.fontFamily.regular, fontSize: 16, color: colors.textPrimary },
});
