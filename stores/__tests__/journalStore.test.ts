import { useJournalStore, sortEntriesDesc } from '../journalStore';

const initialState = useJournalStore.getState();

describe('journalStore', () => {
  beforeEach(() => {
    useJournalStore.setState(initialState);
    jest.restoreAllMocks();
  });

  it('addEntry creates a persisted entry with a jr_ id and resistance defaulted to none', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);

    const id = useJournalStore.getState().addEntry({ body: 'Skipped the run again.' });

    expect(id).toMatch(/^jr_/);
    const entry = useJournalStore.getState().entries[0];
    expect(entry).toEqual(
      expect.objectContaining({
        id,
        date: 1000,
        body: 'Skipped the run again.',
        resistance: 'none',
        promptId: undefined,
        createdAt: 1000,
        updatedAt: 1000,
      })
    );
  });

  it('addEntry stores an explicit resistance tag and promptId', () => {
    jest.spyOn(Date, 'now').mockReturnValue(2000);

    const id = useJournalStore.getState().addEntry({
      body: 'Kept putting it off.',
      resistance: 'avoidance',
      promptId: 'jp_1',
    });

    const entry = useJournalStore.getState().entries.find((e) => e.id === id);
    expect(entry).toEqual(
      expect.objectContaining({ resistance: 'avoidance', promptId: 'jp_1' })
    );
  });

  it('sortEntriesDesc orders entries newest-first by date', () => {
    const nowSpy = jest.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1000);
    useJournalStore.getState().addEntry({ body: 'first' });
    nowSpy.mockReturnValue(3000);
    useJournalStore.getState().addEntry({ body: 'third' });
    nowSpy.mockReturnValue(2000);
    useJournalStore.getState().addEntry({ body: 'second' });

    const sorted = sortEntriesDesc(useJournalStore.getState().entries);
    expect(sorted.map((e) => e.body)).toEqual(['third', 'second', 'first']);
  });

  it('updateEntry updates fields and bumps updatedAt (for LWW)', () => {
    const nowSpy = jest.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1000);
    const id = useJournalStore.getState().addEntry({ body: 'original' });

    nowSpy.mockReturnValue(5000);
    useJournalStore.getState().updateEntry(id, { body: 'edited', resistance: 'fear' });

    const entry = useJournalStore.getState().entries.find((e) => e.id === id);
    expect(entry).toEqual(
      expect.objectContaining({ body: 'edited', resistance: 'fear', createdAt: 1000, updatedAt: 5000 })
    );
  });

  it('removeEntry deletes the entry', () => {
    const id = useJournalStore.getState().addEntry({ body: 'to be removed' });
    expect(useJournalStore.getState().entries).toHaveLength(1);

    useJournalStore.getState().removeEntry(id);

    expect(useJournalStore.getState().entries).toHaveLength(0);
  });
});
