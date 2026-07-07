import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput } from 'react-native';
import { Stack } from 'expo-router';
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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'North Star', presentation: 'modal' }} />
      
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
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 60 },
  section: { marginBottom: 30 },
  sectionTitle: { fontFamily: typography.fontFamily.semibold, fontSize: 18, color: colors.textPrimary, marginBottom: 10 },
  countdown: { fontFamily: typography.fontFamily.mono, fontSize: 32, color: colors.primary, textAlign: 'center', marginVertical: 20 },
  input: { backgroundColor: colors.backgroundSecondary, color: colors.textPrimary, padding: 15, borderRadius: 12, minHeight: 100, fontFamily: typography.fontFamily.regular, fontSize: 16 },
  preceptRow: { flexDirection: 'row', marginBottom: 12 },
  preceptNumber: { fontFamily: typography.fontFamily.mono, fontSize: 14, color: colors.textTertiary, width: 30 },
  preceptText: { flex: 1, fontFamily: typography.fontFamily.regular, fontSize: 16, color: colors.textPrimary },
});
