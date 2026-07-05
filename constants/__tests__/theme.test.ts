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
