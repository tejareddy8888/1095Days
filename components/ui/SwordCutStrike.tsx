import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { colors } from '@/constants/theme';

// ponytail: Skia is a native module — unavailable on web and any dev-client
// build where it hasn't been linked. Load it defensively so a missing/broken
// native module degrades to a no-op instead of crashing the screen.
let SkiaLib: typeof import('@shopify/react-native-skia') | null = null;
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    SkiaLib = require('@shopify/react-native-skia');
  } catch {
    SkiaLib = null;
  }
}

interface SwordCutStrikeProps {
  /** Flip this value (bool/counter) to replay the strike after mount. */
  trigger?: boolean | number;
  size?: number;
}

const DURATION_MS = 380;

/**
 * A single vermillion diagonal "sword-cut" stroke that draws itself on once,
 * on mount and again whenever `trigger` changes. Reserved for signature
 * completion moments (spec Phase 17) — e.g. the deep-work 完 finish stamp.
 */
export function SwordCutStrike({ trigger, size = 160 }: SwordCutStrikeProps) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!SkiaLib) return;
    setProgress(0);
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setProgress(eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [trigger]);

  if (!SkiaLib) return null;

  const { Canvas, Path, Skia } = SkiaLib;
  const pad = size * 0.14;
  // A single diagonal slash, top-right to bottom-left, with a slight brush bow.
  const path = Skia.Path.MakeFromSVGString(
    `M ${size - pad} ${pad} Q ${size / 2} ${size * 0.42} ${pad} ${size - pad}`,
  );
  if (!path) return null;

  return (
    <View style={{ width: size, height: size }} pointerEvents="none" testID="sword-cut-strike">
      <Canvas style={{ width: size, height: size }}>
        <Path
          path={path}
          color={colors.primary}
          style="stroke"
          strokeWidth={size * 0.045}
          strokeCap="round"
          start={0}
          end={progress}
        />
      </Canvas>
    </View>
  );
}
