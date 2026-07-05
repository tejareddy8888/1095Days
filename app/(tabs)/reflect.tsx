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
