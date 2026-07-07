# Phase 3: North Star / Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Create the Identity UI to display and manage the user's North Star (Strategy Statement, Pillars, 21 Precepts, and 1095-day countdown) and integrate it with the existing `identityStore`.

**Architecture:** We will seed the initial 21 Dokkodo precepts as static data. The `identityStore` will provide actions to mutate the Strategy Statement and Pillars. The main UI will be a dedicated modal or route (`app/identity.tsx`) accessible from the Settings tab. The 1095-day countdown logic will be driven by the `horizonStartDate` from the store.

**Tech Stack:** React Native, Expo Router, Zustand (already configured).

## Global Constraints

- Avoid mutating Zustand state array references unnecessarily.
- Use the existing design system tokens from `constants/theme.ts`.
- The UI must render correctly when offline.
- Every task must pass `npm test`, `npm run lint`, and `npm run typecheck`.

---

### Task 1: Dokkodo Seed Data & Store Action

**Files:**
- Create: `data/dokkodo.ts`
- Modify: `stores/identityStore.ts`
- Modify: `stores/__tests__/identityStore.test.ts`

**Interfaces:**
- Produces: `DOKKODO_PRECEPTS` (array of `Precept` objects)
- Produces: `identityStore.initializeNorthStar()`
- Produces: `identityStore.updateStrategyStatement(text: string)`
- Produces: `identityStore.updatePillars(pillars: Pillar[])`

- [x] **Step 1: Write seed data file**

Create `data/dokkodo.ts`:
```typescript
import { Precept } from '@/types';

export const DOKKODO_PRECEPTS: Precept[] = [
  { id: 'prc_1', order: 1, text: 'Accept everything just the way it is.' },
  { id: 'prc_2', order: 2, text: 'Do not seek pleasure for its own sake.' },
  { id: 'prc_3', order: 3, text: 'Do not, under any circumstances, depend on a partial feeling.' },
  { id: 'prc_4', order: 4, text: 'Think lightly of yourself and deeply of the world.' },
  { id: 'prc_5', order: 5, text: 'Be detached from desire your whole life long.' },
  { id: 'prc_6', order: 6, text: 'Do not regret what you have done.' },
  { id: 'prc_7', order: 7, text: 'Never be jealous.' },
  { id: 'prc_8', order: 8, text: 'Never let yourself be saddened by a separation.' },
  { id: 'prc_9', order: 9, text: 'Resentment and complaint are appropriate neither for oneself nor others.' },
  { id: 'prc_10', order: 10, text: 'Do not let yourself be guided by the feeling of lust or love.' },
  { id: 'prc_11', order: 11, text: 'In all things have no preferences.' },
  { id: 'prc_12', order: 12, text: 'Be indifferent to where you live.' },
  { id: 'prc_13', order: 13, text: 'Do not pursue the taste of good food.' },
  { id: 'prc_14', order: 14, text: 'Do not hold on to possessions you no longer need.' },
  { id: 'prc_15', order: 15, text: 'Do not act following customary beliefs.' },
  { id: 'prc_16', order: 16, text: 'Do not collect weapons or practice with weapons beyond what is useful.' },
  { id: 'prc_17', order: 17, text: 'Do not fear death.' },
  { id: 'prc_18', order: 18, text: 'Do not seek to possess either goods or fiefs for your old age.' },
  { id: 'prc_19', order: 19, text: 'Respect Buddha and the gods without counting on their help.' },
  { id: 'prc_20', order: 20, text: 'You may abandon your own body but you must preserve your honour.' },
  { id: 'prc_21', order: 21, text: 'Never stray from the Way.' },
];
```

- [x] **Step 2: Write failing tests for store actions**

In `stores/__tests__/identityStore.test.ts`, add:
```typescript
  it('initializes North Star with default Dokkodo precepts', () => {
    useIdentityStore.getState().initializeNorthStar();
    const state = useIdentityStore.getState();
    expect(state.northStar).not.toBeNull();
    expect(state.northStar?.codeOfConduct.length).toBe(21);
    expect(state.northStar?.horizonDays).toBe(1095);
  });

  it('updates strategy statement', () => {
    useIdentityStore.getState().initializeNorthStar();
    useIdentityStore.getState().updateStrategyStatement('New Strategy');
    expect(useIdentityStore.getState().northStar?.strategyStatement).toBe('New Strategy');
  });
```

- [x] **Step 3: Run test to verify it fails**

Run: `npm test identityStore`
Expected: FAIL (functions not defined)

- [x] **Step 4: Implement store actions**

Modify `stores/identityStore.ts` to add these methods to the interface and implementation:
```typescript
import { DOKKODO_PRECEPTS } from '@/data/dokkodo';
import { Pillar } from '@/types';
// Add to interface:
  initializeNorthStar: () => void;
  updateStrategyStatement: (stmt: string) => void;
  updatePillars: (pillars: Pillar[]) => void;

// Add to implementation:
      initializeNorthStar: () => {
        if (!get().northStar) {
          get().setNorthStar({
            strategyStatement: '',
            pillars: [],
            codeOfConduct: DOKKODO_PRECEPTS,
            horizonStartDate: Date.now(),
            horizonDays: 1095,
          });
        }
      },
      updateStrategyStatement: (stmt) => {
        const ns = get().northStar;
        if (ns) get().setNorthStar({ ...ns, strategyStatement: stmt });
      },
      updatePillars: (pillars) => {
        const ns = get().northStar;
        if (ns) get().setNorthStar({ ...ns, pillars });
      },
```

- [x] **Step 5: Run tests to verify they pass**

Run: `npm test identityStore`
Expected: PASS

- [x] **Step 6: Commit**

```bash
git add data/dokkodo.ts stores/identityStore.ts stores/__tests__/identityStore.test.ts
git commit -m "feat: add dokkodo precepts seed and identity store actions"
```

---

### Task 2: North Star UI Screen

**Files:**
- Create: `app/identity.tsx`
- Modify: `app/(tabs)/settings.tsx`

**Interfaces:**
- Consumes: `useIdentityStore`

- [x] **Step 1: Create Identity Screen**

Create `app/identity.tsx`:
```tsx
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
          placeholderTextColor={colors.textMuted}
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
  sectionTitle: { fontFamily: typography.fontFamily.semibold, fontSize: 18, color: colors.text, marginBottom: 10 },
  countdown: { fontFamily: typography.fontFamily.mono, fontSize: 32, color: colors.primary, textAlign: 'center', marginVertical: 20 },
  input: { backgroundColor: colors.surface, color: colors.text, padding: 15, borderRadius: 12, minHeight: 100, fontFamily: typography.fontFamily.regular, fontSize: 16 },
  preceptRow: { flexDirection: 'row', marginBottom: 12 },
  preceptNumber: { fontFamily: typography.fontFamily.mono, fontSize: 14, color: colors.textMuted, width: 30 },
  preceptText: { flex: 1, fontFamily: typography.fontFamily.regular, fontSize: 16, color: colors.text },
});
```

- [x] **Step 2: Add Link from Settings**

Modify `app/(tabs)/settings.tsx` to add a button/link to the North Star. Add `useRouter` from `expo-router` and inside the settings list add:
```tsx
// Inside Settings component:
import { useRouter } from 'expo-router';
// ... inside component:
const router = useRouter();

// Inside the scroll view list, above the Developer section:
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Identity</Text>
          <View style={styles.card}>
            <Button
              title="View North Star"
              onPress={() => router.push('/identity')}
              variant="outline"
            />
          </View>
        </View>
```
*(Make sure to import `Button` from `@/components/ui/Button` if not already imported).*

- [x] **Step 3: Run lint/typecheck**

Run: `npm run typecheck && npm run lint`
Expected: PASS

- [x] **Step 4: Commit**

```bash
git add app/identity.tsx app/\(tabs\)/settings.tsx
git commit -m "feat: add identity screen and settings link"
```
