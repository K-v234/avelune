import { deleteSymptom, listSymptomsForDate, saveSymptom } from '../symptomRepository';

describe('symptom repository', () => {
  const db = {
    getAllAsync: jest.fn().mockResolvedValue([]),
    runAsync: jest.fn().mockResolvedValue({ changes: 1 }),
  } as any;

  beforeEach(() => jest.clearAllMocks());

  it('lists symptoms for a validated date', async () => {
    await listSymptomsForDate(db, '2026-01-02');
    expect(db.getAllAsync).toHaveBeenCalledWith(
      'SELECT * FROM symptom_entries WHERE date = ? ORDER BY id ASC',
      '2026-01-02',
    );
  });

  it('upserts a symptom for a date, avoiding duplicate daily rows', async () => {
    await saveSymptom(db, { date: '2026-01-02', symptom: 'cramps', severity: 4, note: 'After lunch' });
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('ON CONFLICT(date, symptom)'), '2026-01-02', 'cramps', 4, 'After lunch', expect.any(String), expect.any(String), null, null);
  });

  it('rejects future dates and invalid severity', async () => {
    await expect(saveSymptom(db, { date: '2099-01-02', symptom: 'cramps', severity: 2 })).rejects.toThrow('future date');
    await expect(saveSymptom(db, { date: '2026-01-02', symptom: 'cramps', severity: 11 })).rejects.toThrow('1 to 10');
  });

  it('validates notes before writing', async () => {
    await expect(saveSymptom(db, { date: '2026-01-02', symptom: 'other', severity: 1, note: 'x'.repeat(501) })).rejects.toThrow('500 characters');
    expect(db.runAsync).not.toHaveBeenCalled();
  });

  it('deletes a single entry by ID', async () => {
    await deleteSymptom(db, 9);
    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM symptom_entries WHERE id = ?', 9);
  });
});
