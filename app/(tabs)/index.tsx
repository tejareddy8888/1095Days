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
