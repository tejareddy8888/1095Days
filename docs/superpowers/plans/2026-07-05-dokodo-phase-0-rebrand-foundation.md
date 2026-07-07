# Dokodo Phase 0 — Rebrand & Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand the app from "1095 Days" to Dokodo (new bundle id, vermillion theme anchor, kanji accents), add `@shopify/react-native-skia`, and restructure the tab bar to the six-tab Dokodo scaffold with all existing fitness/hiking screens still working.

**Architecture:** Pure identity/UI-shell work — no store, physiology, or data changes. Fitness tab screens move into a nested `body/` stack; four new tabs are placeholders. Theme change is a token swap (`primary` → vermillion) plus new `kanji`/`card`-radius tokens; the coral `live` HR anchor and the HR-zone spectrum are untouched.

**Tech Stack:** Expo SDK 54 / RN 0.81, expo-router (typed routes), Zustand (untouched), ts-jest, `@shopify/react-native-skia` (install + link only in this phase).

**Spec:** `docs/superpowers/specs/2026-07-05-dokodo-personal-os-v1.1-supabase-design.md` (§2 Identity, §4 routes, §9 Phase 0 row).

## Global Constraints

- Styling only via `constants/theme.ts` tokens — no hardcoded hex outside that file.
- Coral `live` (`#FF4D5E`) stays the HR signal color; vermillion (`#D93A2B`) is the new `primary`. `hrZoneSpectrum` and `setTypeColors` must not change.
- `app/` stays presentational; do not touch stores or `utils/` physiology math.
- iOS is the only verified platform (Android config edited but unbuilt).
- `ios/` and `android/` are gitignored — regenerate freely with `npm run prebuild`.
- Every task ends with `npm run lint` and `npm test` green (full `npm run typecheck` gate lives in Task 5, after typed routes regenerate — see Task 4 Step 8 note).
- Data loss from the bundle-id change is **accepted and decided** — do not add migration code.
- New app identity strings, exact values: name **Dokodo**, slug **dokodo**, scheme **dokodo**, iOS bundle **com.dokodo.app**, Android package **com.dokodo.app**, version **1.0.0**, wordmark **独行道**.

---

### Task 1: Rebrand identity strings

**Files:**
- Modify: `app.json`
- Modify: `package.json:2` (name), `package.json:13` (clean:ios script)
- Modify: `app/onboarding.tsx:50`
- Modify: `CLAUDE.md` (project title line), `GEMINI.md` (same line — keep in sync per CLAUDE.md)

**Interfaces:**
- Consumes: nothing.
- Produces: app identity consumed by Task 3's `prebuild` (bundle id lands in regenerated `ios/`) and Task 5's device build. No code symbols.

- [x] **Step 1: Rewrite `app.json` identity + permission strings**

Apply exactly these changes (leave every key not listed untouched, including `plugins` order, `splash`, `icon` — icon redesign is deferred, existing `icon-v2.png` stays):

```jsonc
// app.json — changed keys only
{
  "expo": {
    "name": "Dokodo",
    "slug": "dokodo",
    "version": "1.0.0",
    "scheme": "dokodo",
    "ios": {
      "bundleIdentifier": "com.dokodo.app",
      "infoPlist": {
        // UIBackgroundModes, ITSAppUsesNonExemptEncryption, NSHealth* stay as-is
        "NSLocationWhenInUseUsageDescription": "Allow Dokodo to track your hiking route with GPS.",
        "NSLocationAlwaysAndWhenInUseUsageDescription": "Allow Dokodo to continue tracking your hike when the app is in the background."
      }
    },
    "android": {
      "package": "com.dokodo.app"
    },
    "plugins": [
      // only the string values inside these two plugin configs change:
      ["expo-location", {
        "locationAlwaysAndWhenInUsePermission": "Allow Dokodo to track your hiking route.",
        "locationWhenInUsePermission": "Allow Dokodo to track your hiking route.",
        // isIosBackgroundLocationEnabled etc. stay as-is
      }],
      ["expo-sensors", {
        "motionPermission": "Allow Dokodo to access barometric data for accurate elevation tracking."
      }]
    ],
    "extra": {
      "router": {}
      // DELETE the "eas" block entirely — the projectId is bound to slug
      // "fitness-tracker"; a future `eas init` re-links a fresh project.
    }
  }
}
```

- [x] **Step 2: Validate the config parses**

Run: `npx expo config --type public | head -20`
Expected: prints resolved config with `"name": "Dokodo"`, `"slug": "dokodo"` — no schema errors.

- [x] **Step 3: Update `package.json`**

Line 2: `"name": "1095Days"` → `"name": "dokodo"`.
Line 3: `"version": "1.2.2"` → `"version": "1.0.0"`.
Line 13: `"clean:ios": "rm -rf ios && rm -rf ~/Library/Developer/Xcode/DerivedData/1095Days-*"` → `"clean:ios": "rm -rf ios && rm -rf ~/Library/Developer/Xcode/DerivedData/Dokodo-*"`.

- [x] **Step 4: Update user-facing brand string in onboarding**

`app/onboarding.tsx:50`:

```tsx
// before
<Text style={styles.welcomeTitle}>1095 Days</Text>
// after
<Text style={styles.welcomeTitle}>Dokodo</Text>
```

Then sweep for stragglers: `grep -rn "1095 Days\|Days 1095" app components utils stores constants --include="*.ts*"`
Expected: only `constants/theme.ts:1` (header comment — Task 2 rewrites it). Fix any other hit the same way.

- [x] **Step 5: Update project docs' title lines**

In `CLAUDE.md`, change the `## Project` opening sentence to name **Dokodo** (keep the rest of the sentence: offline-first tracker → becoming the Dokodo personal OS, spec-linked). Make the same edit in `GEMINI.md` (the two files must stay in sync per CLAUDE.md's own rule).

- [x] **Step 6: Verify and commit**

Run: `npm run lint && npm test`
Expected: both green (no TS/test surface touched).

```bash
git add app.json package.json app/onboarding.tsx CLAUDE.md GEMINI.md
git commit -m "feat(rebrand): rename app to Dokodo — new bundle id, slug, scheme, permission strings"
```

---

### Task 2: Theme tokens — vermillion anchor, kanji map, card radius

**Files:**
- Test: `constants/__tests__/theme.test.ts` (create)
- Modify: `constants/theme.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `colors.primary === '#D93A2B'` (+ `colors.vermillion` alias), `colors.live === '#FF4D5E'` (unchanged), `kanji` export `{ wordmark: '独行道', capture: '捕', way: '道', execute: '戦', reflect: '心', done: '完' }`, `borderRadius.card === 18`. Task 4's placeholder screens import `kanji` and `borderRadius.card`.

- [x] **Step 1: Write the failing test**

Create `constants/__tests__/theme.test.ts`:

```ts
import { borderRadius, colors, kanji } from '@/constants/theme';

describe('Dokodo theme tokens', () => {
  it('anchors primary on vermillion seal-red', () => {
    expect(colors.primary).toBe('#D93A2B');
    expect(colors.vermillion).toBe('#D93A2B');
  });

  it('keeps the coral live HR anchor and zone spectrum unchanged', () => {
    expect(colors.live).toBe('#FF4D5E');
    expect(colors.hrZone5).toBe('#FF4D5E');
  });

  it('exposes the kanji accent map', () => {
    expect(kanji.wordmark).toBe('独行道');
    expect(kanji.capture).toBe('捕');
    expect(kanji.way).toBe('道');
    expect(kanji.execute).toBe('戦');
    expect(kanji.reflect).toBe('心');
    expect(kanji.done).toBe('完');
  });

  it('adds the soft card radius', () => {
    expect(borderRadius.card).toBe(18);
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npx jest constants/__tests__/theme.test.ts`
Expected: FAIL — `colors.primary` is `'#FF4D5E'`, `kanji` has no export member.

- [x] **Step 3: Edit `constants/theme.ts`**

3a. Replace the file-header comment (lines 1–4):

```ts
// Dokodo (独行道) Design System — "Heart-Rate Instrument, softened"
// Deep charcoal surfaces, a vermillion seal-red primary anchor, the coral
// heartbeat reserved for live HR, and the HR-zone spectrum as the functional
// color language. Numerics stay monospace so digits read like a monitor.
```

3b. In `colors`, replace the Accent/Brand block (keep the `live` block below it exactly as-is):

```ts
  // Accent / Brand — vermillion seal-red (朱), the samurai signature
  primary: '#D93A2B',            // Vermillion — primary actions / brand anchor
  primaryDark: '#B72E22',        // Pressed state
  primaryLight: '#E5604F',       // Hover / subtle accents
  primaryMuted: 'rgba(217, 58, 43, 0.15)', // Tinted backgrounds
  vermillion: '#D93A2B',         // Explicit alias for brand references
```

3c. In `borderRadius`, add one entry after `'3xl': 24,`:

```ts
  card: 18,   // soft-skin card radius (hybrid skin decision, spec §2)
```

3d. After the `setTypeColors` export, add:

```ts
/**
 * Kanji accents — quiet identity glyphs (spec §2). Use sparingly:
 * section headers, watermarks, the hanko "done" stamp.
 */
export const kanji = {
  wordmark: '独行道',
  capture: '捕',
  way: '道',
  execute: '戦',
  reflect: '心',
  done: '完',
} as const;
```

3e. Add `kanji,` to the default `theme` object (after `hrZoneSpectrum,`).

Do NOT touch: `live`/`liveMuted`, `hrZone1..5`, `hrZoneSpectrum`, `setTypeColors`, `shadows.glow` (stays keyed to `colors.live`), `tabBar` (its `activeColor: colors.primary` picks up vermillion automatically).

- [x] **Step 4: Run test to verify it passes**

Run: `npx jest constants/__tests__/theme.test.ts`
Expected: PASS (4 tests).

- [x] **Step 5: Full verification and commit**

Run: `npm run lint && npm test`
Expected: green — existing suites don't assert on `colors.primary`. If one does, update the assertion to `'#D93A2B'` (identity change is intended).

```bash
git add constants/theme.ts constants/__tests__/theme.test.ts
git commit -m "feat(theme): vermillion primary anchor, kanji accent map, soft card radius"
```

---

### Task 3: Add @shopify/react-native-skia and regenerate native project

**Files:**
- Modify: `package.json` / `package-lock.json` (via CLI, no manual edit)

**Interfaces:**
- Consumes: Task 1's `app.json` (prebuild bakes the new bundle id).
- Produces: skia pod linked in `ios/` for Task 5's device build. No JS imports yet — Phase 17 consumes it. Do not add any Skia usage/demo code (YAGNI).

- [x] **Step 1: Install via expo (version-pinned to SDK 54)**

Run: `npx expo install @shopify/react-native-skia`
Expected: `package.json` gains the dependency at the SDK-54-compatible version.

- [x] **Step 2: Verify JS side is inert**

Run: `npm run lint && npm test`
Expected: green — nothing imports skia; jest config untouched (add a mock only if a future phase imports it in tested code).

- [x] **Step 3: Regenerate native dirs**

Run: `npm run prebuild`  (= `expo prebuild --clean`)
Expected: completes without error; `grep -r "com.dokodo.app" ios/*/project.pbxproj` finds the new bundle id; `grep -i skia ios/Podfile.lock` shows the pod. (`ios/` is gitignored — nothing to commit from it.)

- [x] **Step 4: Commit**  — done (`@shopify/react-native-skia@2.2.12` in `package.json`; pod present in `ios/Podfile.lock`; landed via the lockfile-sync commit).

```bash
git add package.json package-lock.json
git commit -m "feat(deps): add @shopify/react-native-skia for sumi-e visuals"
```

---

### Task 4: Six-tab Dokodo scaffold — Body nested stack + placeholder tabs

**Files:**
- Create: `components/ui/PlaceholderScreen.tsx`
- Create: `app/(tabs)/plan.tsx`, `app/(tabs)/goals.tsx`, `app/(tabs)/reflect.tsx`
- Create: `app/(tabs)/body/_layout.tsx`
- Move (git mv): `app/(tabs)/index.tsx` → `app/(tabs)/body/index.tsx`; `app/(tabs)/history.tsx` → `app/(tabs)/body/history.tsx`; `app/(tabs)/exercises.tsx` → `app/(tabs)/body/exercises.tsx`; `app/(tabs)/workout.tsx` → `app/(tabs)/body/workout.tsx`
- Create: new `app/(tabs)/index.tsx` (Today placeholder)
- Rewrite: `app/(tabs)/_layout.tsx`
- Modify: `app/(tabs)/body/index.tsx` (2 route fixes + nav row), `app/active-hike.tsx:58` (route fix)

**Interfaces:**
- Consumes: `kanji`, `borderRadius.card`, `colors`, `spacing`, `textStyles` from Task 2.
- Produces: routes `/(tabs)` (Today), `/(tabs)/plan`, `/(tabs)/goals`, `/(tabs)/reflect`, `/(tabs)/body`, `/(tabs)/body/history`, `/(tabs)/body/exercises`, `/(tabs)/body/workout`, `/(tabs)/settings`; component `PlaceholderScreen({ kanjiGlyph, title, subtitle })`. Later phases replace the placeholders in place.

- [x] **Step 1: Create the shared placeholder component**

`components/ui/PlaceholderScreen.tsx`:

```tsx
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
```

- [x] **Step 2: Move the fitness screens into the nested `body/` group**

```bash
mkdir -p "app/(tabs)/body"
git mv "app/(tabs)/index.tsx" "app/(tabs)/body/index.tsx"
git mv "app/(tabs)/history.tsx" "app/(tabs)/body/history.tsx"
git mv "app/(tabs)/exercises.tsx" "app/(tabs)/body/exercises.tsx"
git mv "app/(tabs)/workout.tsx" "app/(tabs)/body/workout.tsx"
```

Create `app/(tabs)/body/_layout.tsx`:

```tsx
import { Stack } from 'expo-router';

export default function BodyLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

- [x] **Step 3: Fix the three stale route references**

`app/(tabs)/body/index.tsx` line ~216: `router.push('/workout')` → `router.push('/body/workout')`.
`app/(tabs)/body/index.tsx` line ~230: `router.push('/workout')` → `router.push('/body/workout')`.
`app/active-hike.tsx:58`: `router.replace('/(tabs)/workout')` → `router.replace('/(tabs)/body/workout')`.

- [x] **Step 4: Give the Body dashboard links to its former sibling tabs**

In `app/(tabs)/body/index.tsx`, directly after the hiking quick-action `</Pressable>` (closes around line 249), insert:

```tsx
        <View style={styles.bodyNavRow}>
          <Pressable style={styles.bodyNavPill} onPress={() => router.push('/body/history')}>
            <Text style={styles.bodyNavLabel}>History</Text>
          </Pressable>
          <Pressable style={styles.bodyNavPill} onPress={() => router.push('/body/exercises')}>
            <Text style={styles.bodyNavLabel}>Exercises</Text>
          </Pressable>
        </View>
```

Add to the file's `StyleSheet.create` block:

```ts
  bodyNavRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  bodyNavPill: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  bodyNavLabel: {
    ...textStyles.buttonSmall,
    color: colors.textPrimary,
  },
```

If `borderRadius` or `textStyles` are missing from the file's existing `@/constants/theme` import, extend that import — do not add a second import line.

- [x] **Step 5: Create the three placeholder tabs and the Today stub**

`app/(tabs)/plan.tsx`:

```tsx
import PlaceholderScreen from '@/components/ui/PlaceholderScreen';
import { kanji } from '@/constants/theme';

export default function PlanScreen() {
  return (
    <PlaceholderScreen
      kanjiGlyph={kanji.way}
      title="Plan"
      subtitle="Time-block timeline arrives in Phase 9."
    />
  );
}
```

`app/(tabs)/goals.tsx`:

```tsx
import PlaceholderScreen from '@/components/ui/PlaceholderScreen';
import { kanji } from '@/constants/theme';

export default function GoalsScreen() {
  return (
    <PlaceholderScreen
      kanjiGlyph={kanji.execute}
      title="Goals"
      subtitle="Monthly and weekly goals arrive in Phase 7."
    />
  );
}
```

`app/(tabs)/reflect.tsx`:

```tsx
import PlaceholderScreen from '@/components/ui/PlaceholderScreen';
import { kanji } from '@/constants/theme';

export default function ReflectScreen() {
  return (
    <PlaceholderScreen
      kanjiGlyph={kanji.reflect}
      title="Reflect"
      subtitle="Integration and Shadow journal arrive in Phase 13."
    />
  );
}
```

New `app/(tabs)/index.tsx` (Today / Command Center stub):

```tsx
import PlaceholderScreen from '@/components/ui/PlaceholderScreen';
import { kanji } from '@/constants/theme';

export default function TodayScreen() {
  return (
    <PlaceholderScreen
      kanjiGlyph={kanji.wordmark}
      title="Dokodo"
      subtitle="Command Center arrives in Phase 16. Your training lives in Body."
    />
  );
}
```

- [x] **Step 6: Rewrite the tab layout for six tabs**

Replace `app/(tabs)/_layout.tsx` entirely:

```tsx
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, tabBar, typography } from '@/constants/theme';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActiveWorkoutBanner from '@/components/workout/ActiveWorkoutBanner';
import ActiveHikeBanner from '@/components/hiking/ActiveHikeBanner';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useHikingStore } from '@/stores/hikingStore';

type TabIconName = React.ComponentProps<typeof Ionicons>['name'];

interface TabDef {
  name: string;
  title: string;
  icon: TabIconName;
  iconOutline: TabIconName;
}

const TAB_DEFS: TabDef[] = [
  { name: 'index', title: 'Today', icon: 'sunny', iconOutline: 'sunny-outline' },
  { name: 'plan', title: 'Plan', icon: 'calendar', iconOutline: 'calendar-outline' },
  { name: 'goals', title: 'Goals', icon: 'flag', iconOutline: 'flag-outline' },
  { name: 'reflect', title: 'Reflect', icon: 'journal', iconOutline: 'journal-outline' },
  { name: 'body', title: 'Body', icon: 'barbell', iconOutline: 'barbell-outline' },
  { name: 'settings', title: 'Settings', icon: 'settings', iconOutline: 'settings-outline' },
];

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { activeWorkout } = useWorkoutStore();
  const { activeHike } = useHikingStore();
  const hasBanner = !!activeWorkout || !!activeHike;

  return (
    <View style={{ flex: 1 }}>
      {hasBanner && (
        <View style={{ paddingTop: insets.top, backgroundColor: colors.backgroundSecondary }}>
          <ActiveWorkoutBanner />
          <ActiveHikeBanner />
        </View>
      )}
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: tabBar.activeColor,
          tabBarInactiveTintColor: tabBar.inactiveColor,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabBarLabel,
          headerShown: false,
          tabBarHideOnKeyboard: true,
        }}
      >
        {TAB_DEFS.map(({ name, title, icon, iconOutline }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarButtonTestID: `${name === 'index' ? 'today' : name}-tab`,
              tabBarIcon: ({ color, focused }) => (
                <Ionicons name={focused ? icon : iconOutline} size={tabBar.iconSize} color={color} />
              ),
            }}
          />
        ))}
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: tabBar.backgroundColor,
    borderTopColor: tabBar.borderColor,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: tabBar.height,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 8,
  },
  tabBarLabel: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: tabBar.labelSize,
    fontWeight: typography.fontWeight.medium,
    letterSpacing: 0.3,
  },
});
```

(The coral center "+" workout button is gone on purpose — workout start lives inside Body; a global quick-add pill returns in Phase 4 with capture.)

- [x] **Step 7: Sweep for other references to the moved tab routes**

Run: `grep -rn "'/history'\|'/exercises'\|'(tabs)/history'\|'(tabs)/exercises'" app components --include="*.tsx"`
Expected: no hits (pre-move audit found none). Fix any hit by prefixing `/body`.

- [x] **Step 8: Verify and commit**

Run: `npm run lint && npm test`
Expected: green.

Note: `npm run typecheck` may fail here on stale typed-route definitions (`.expo/types` still lists `/workout` etc.). That's expected — types regenerate when Metro runs in Task 5. Don't chase it now.

```bash
git add "app/(tabs)" app/active-hike.tsx components/ui/PlaceholderScreen.tsx
git commit -m "feat(scaffold): six-tab Dokodo layout — Body nested stack, placeholder tabs"
```

---

### Task 5: Device build, acceptance pass, typecheck gate

**Files:**
- No planned edits — fixes only if acceptance fails.

**Interfaces:**
- Consumes: everything above.
- Produces: Phase 0 acceptance evidence (spec §9 row 0): fresh install boots as Dokodo on a physical iPhone; all fitness/hiking screens load.

- [x] **Step 1: Build to the physical iPhone**

Plug in the device, then: `npm run ios -- --device`
Expected: build succeeds (skia pod compiles, bundle id `com.dokodo.app`); a NEW app "Dokodo" installs alongside/instead of "Days 1095" (old app's data is intentionally orphaned — delete the old app manually when convenient).

- [x] **Step 2: Regenerated typed routes → full typecheck**

Metro ran, so `.expo/types` is fresh. Run: `npm run typecheck`
Expected: clean. If it flags a route string, fix the string (routes are now `/body/...`) and re-run.

- [x] **Step 3: Manual acceptance checklist (on device)**

- App icon label reads **Dokodo**; splash boots on charcoal.
- Six tabs render: Today · Plan · Goals · Reflect · Body · Settings; active tint is vermillion.
- Today/Plan/Goals/Reflect show kanji placeholder cards (独行道 / 道 / 戦 / 心).
- Body tab: dashboard loads (BpmHero, day counter, quick actions); History and Exercises open via the new pills; "Ready to train?" opens the workout screen; back-swipe returns.
- Start a workout → active-workout screen works, banner shows above tabs, HR connects (Polar H10 if at hand).
- Start/stop a hike from Body → GPS permission prompt shows **Dokodo** wording; active-hike screen loads; finishing navigates back to `/(tabs)/body/workout`.
- Settings, weight-history, template, exercise-detail, workout-summary routes all open.
- Onboarding (Settings → reset onboarding, if available, or fresh install): welcome screen says **Dokodo**.

- [x] **Step 4: Final verification and commit any acceptance fixes**

Run: `npm run typecheck && npm run lint && npm test`
Expected: all green.

```bash
git status --short   # commit only files you actually had to fix, with messages like:
# git commit -m "fix(scaffold): <what acceptance surfaced>"
```

---

## Self-Review Notes

- **Spec coverage (Phase 0 row):** rename ✔ (Task 1), bundle id ✔ (Task 1+3), permission strings ✔ (Task 1), vermillion/sumi-e tokens ✔ (Task 2), skia ✔ (Task 3), tab scaffold ✔ (Task 4), boots-on-device + fitness screens load ✔ (Task 5). Icon artwork and calligraphic kanji font are direction-only in the spec — deliberately deferred (icon: later design pass; brush font: Phase 17).
- **Known deferrals:** EAS project re-init (`eas init`) happens whenever the next EAS build is needed — local `expo run:ios` doesn't need it. `frontend-design` visual pass beyond tokens/placeholders lands with the first real feature screens (Phase 3+), not on stubs.
- **Type consistency:** `PlaceholderScreen({ kanjiGlyph, title, subtitle })` used identically in all four stubs; `kanji`/`borderRadius.card` names match Task 2's test.

---

## UI/UX Validation Follow-ups (agreed 2026-07-06)

From a UI/UX pass over the scaffold + the old tested screenshots (`.ai/NewTesting16Apr2026`, pre-rebrand green build). Layout defects survive the token-swap; theme defects do not. Reviewed and agreed with the user.

**Fixing now (verifiable in current code):**
- [x] **Dynamic screen titles hard-clip** — titles bound to user/library names use `...textStyles.h1` with no `numberOfLines`, so a long name is cut at the container edge with no ellipsis (the "Leg Day (Quads," symptom). Fix = wrap to 2 lines (`numberOfLines={2}`, ruleset prefers wrapping over truncation): `app/exercise/[id].tsx`, `app/active-hike.tsx`, `app/workout-summary/[id].tsx`.
- [x] **Exercises filter strip ↔ result count spacing** — the horizontal filter ScrollView sat tight against the result count. Fix = real bottom spacing on the ScrollView box + `marginTop` on the count so overlap is structurally impossible (`app/(tabs)/body/exercises.tsx`).

**Track — confirm on a live simulator/device run before touching (pre-rebrand shots, can't repro from code alone):**
- [ ] **No blank loading/empty surfaces** — one old shot was a blank surface with a garbled status-bar clock. Every data screen needs a skeleton (>300ms) + a Musashi-voiced empty state. (Command Center below specifies both — use it as the template.)
- [ ] **Six-tab bar at 10px labels** — 6 tabs exceed the ≤5 bottom-nav guideline and 10px labels risk clipping under largest Dynamic Type. Test at max Dynamic Type; go icon-forward with `accessibilityLabel` if labels clip.

**Migration (opportunistic, as each screen is touched):**
- [ ] **Fitness cards: hard border → soft elevation** — the locked hybrid skin is "soft elevated cards, shadow, no hard borders." Swap `borderWidth`/`border` → `shadows.md` and radius → `borderRadius.card` when a screen is next edited.
