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
