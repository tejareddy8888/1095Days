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
