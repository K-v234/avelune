import { cleanTags, saveJournal } from '../journalRepository';

describe('journal', () => {
  it('tidies tags', () => expect(cleanTags(' Calm, work ,calm,, ')).toBe('calm, work'));
  it('rejects an empty entry and a future date', async () => {
    const db = { runAsync: jest.fn() } as never;
    await expect(saveJournal(db, { date: '2026-01-01', body: '  ' })).rejects.toThrow('Write between');
    await expect(saveJournal(db, { date: '2999-01-01', body: 'x' })).rejects.toThrow('future');
  });
});
