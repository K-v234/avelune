import {
  deleteDoctorVisit, deleteKnowledgeEntry, saveDoctorVisit, saveKnowledgeEntry,
} from '../recordsRepository';

describe('doctor visit preparation', () => {
  const db = { runAsync: jest.fn().mockResolvedValue({ changes: 1 }) } as any;
  beforeEach(() => jest.clearAllMocks());

  it('creates a visit preparation record with questions and notes', async () => {
    await saveDoctorVisit(db, {
      visitDate: '2026-02-10', clinician: 'Dr Lee', reason: 'Recurring headaches',
      questions: 'What should I track?', notes: 'Bring symptom dates', followUpDate: '2026-03-10',
    });
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO doctor_visit_notes'), '2026-02-10', 'Dr Lee', 'Recurring headaches', 'What should I track?', 'Bring symptom dates', '2026-03-10', expect.any(String), expect.any(String));
  });

  it('updates an existing visit and rejects missing rows', async () => {
    await saveDoctorVisit(db, { id: 3, visitDate: '2026-02-10' });
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('UPDATE doctor_visit_notes'), '2026-02-10', null, null, null, null, null, expect.any(String), 3);
    db.runAsync.mockResolvedValueOnce({ changes: 0 });
    await expect(saveDoctorVisit(db, { id: 3, visitDate: '2026-02-10' })).rejects.toThrow('no longer exists');
  });

  it('validates visit and follow-up dates and text lengths', async () => {
    await expect(saveDoctorVisit(db, { visitDate: '2026-02-30' })).rejects.toThrow();
    await expect(saveDoctorVisit(db, { visitDate: '2026-02-10', reason: 'x'.repeat(501) })).rejects.toThrow('500 characters');
    await expect(saveDoctorVisit(db, { visitDate: '2026-02-10', followUpDate: 'bad-date' })).rejects.toThrow();
  });

  it('deletes a visit record', async () => {
    await deleteDoctorVisit(db, 3);
    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM doctor_visit_notes WHERE id = ?', 3);
  });
});

describe('personal knowledge library', () => {
  const db = { runAsync: jest.fn().mockResolvedValue({ changes: 1 }) } as any;
  beforeEach(() => jest.clearAllMocks());

  it('creates and edits entries', async () => {
    await saveKnowledgeEntry(db, { category: 'body', title: 'My notes', content: 'Remember this' });
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO knowledge_entries'), 'body', 'My notes', 'Remember this', expect.any(String), expect.any(String));
    await saveKnowledgeEntry(db, { id: 8, category: 'cycle', title: 'Cycle', content: 'Question' });
    expect(db.runAsync).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE knowledge_entries'), 'cycle', 'Cycle', 'Question', expect.any(String), 8);
  });

  it('rejects blank or overlong content', async () => {
    await expect(saveKnowledgeEntry(db, { category: 'other', title: ' ', content: 'test' })).rejects.toThrow('Title');
    await expect(saveKnowledgeEntry(db, { category: 'other', title: 'Title', content: ' ' })).rejects.toThrow('Entry');
    await expect(saveKnowledgeEntry(db, { category: 'other', title: 'Title', content: 'x'.repeat(4001) })).rejects.toThrow('4,000');
  });

  it('deletes an entry', async () => {
    await deleteKnowledgeEntry(db, 4);
    expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM knowledge_entries WHERE id = ?', 4);
  });
});
