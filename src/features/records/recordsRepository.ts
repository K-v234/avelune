import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '@/database/transactions';
import { parseLocalDate } from '@/lib/date';

export type KnowledgeCategory = 'body' | 'cycle' | 'wellness' | 'questions' | 'other';

export interface DoctorVisitNote {
  id: number;
  visit_date: string;
  clinician: string | null;
  reason: string | null;
  questions: string | null;
  notes: string | null;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeEntry {
  id: number;
  category: KnowledgeCategory;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

function optionalText(value: string | null | undefined, field: string, max: number): string | null {
  const clean = value?.trim() || null;
  if (clean && clean.length > max) throw new Error(`${field} must be ${max} characters or fewer.`);
  return clean;
}

export async function listDoctorVisits(db: SQLiteDatabase): Promise<DoctorVisitNote[]> {
  return db.getAllAsync<DoctorVisitNote>('SELECT * FROM doctor_visit_notes ORDER BY visit_date DESC, id DESC');
}

export async function saveDoctorVisit(
  db: SQLiteDatabase,
  input: {
    id?: number | null;
    visitDate: string;
    clinician?: string | null;
    reason?: string | null;
    questions?: string | null;
    notes?: string | null;
    followUpDate?: string | null;
  },
): Promise<void> {
  parseLocalDate(input.visitDate);
  const followUpDate = input.followUpDate?.trim() || null;
  if (followUpDate) parseLocalDate(followUpDate);
  const clinician = optionalText(input.clinician, 'Clinician', 120);
  const reason = optionalText(input.reason, 'Reason', 500);
  const questions = optionalText(input.questions, 'Questions', 2000);
  const notes = optionalText(input.notes, 'Visit notes', 4000);
  const now = new Date().toISOString();

  if (input.id != null) {
    const id = input.id;
    if (!Number.isInteger(id) || id < 1) throw new Error('Invalid visit record.');
    const result = await withDatabaseLock(db, () => db.runAsync(
      `UPDATE doctor_visit_notes SET visit_date = ?, clinician = ?, reason = ?,
       questions = ?, notes = ?, follow_up_date = ?, updated_at = ? WHERE id = ?`,
      input.visitDate, clinician, reason, questions, notes, followUpDate, now, id,
    ));
    if (result.changes !== 1) throw new Error('This visit record no longer exists. Refresh and try again.');
    return;
  }

  await withDatabaseLock(db, () => db.runAsync(
    `INSERT INTO doctor_visit_notes
     (visit_date, clinician, reason, questions, notes, follow_up_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.visitDate, clinician, reason, questions, notes, followUpDate, now, now,
  ));
}

export async function deleteDoctorVisit(db: SQLiteDatabase, id: number): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid visit record.');
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM doctor_visit_notes WHERE id = ?', id));
}

export async function listKnowledgeEntries(db: SQLiteDatabase): Promise<KnowledgeEntry[]> {
  return db.getAllAsync<KnowledgeEntry>('SELECT * FROM knowledge_entries ORDER BY updated_at DESC, id DESC');
}

export async function saveKnowledgeEntry(
  db: SQLiteDatabase,
  input: { id?: number | null; category: KnowledgeCategory; title: string; content: string },
): Promise<void> {
  if (!['body', 'cycle', 'wellness', 'questions', 'other'].includes(input.category)) throw new Error('Choose a valid category.');
  const title = input.title.trim();
  const content = input.content.trim();
  if (!title || title.length > 100) throw new Error('Title must be between 1 and 100 characters.');
  if (!content || content.length > 4000) throw new Error('Entry must be between 1 and 4,000 characters.');
  const now = new Date().toISOString();
  if (input.id != null) {
    const id = input.id;
    if (!Number.isInteger(id) || id < 1) throw new Error('Invalid library entry.');
    const result = await withDatabaseLock(db, () => db.runAsync(
      'UPDATE knowledge_entries SET category = ?, title = ?, content = ?, updated_at = ? WHERE id = ?',
      input.category, title, content, now, id,
    ));
    if (result.changes !== 1) throw new Error('This library entry no longer exists. Refresh and try again.');
    return;
  }
  await withDatabaseLock(db, () => db.runAsync(
    'INSERT INTO knowledge_entries (category, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    input.category, title, content, now, now,
  ));
}

export async function deleteKnowledgeEntry(db: SQLiteDatabase, id: number): Promise<void> {
  if (!Number.isInteger(id) || id < 1) throw new Error('Invalid library entry.');
  await withDatabaseLock(db, () => db.runAsync('DELETE FROM knowledge_entries WHERE id = ?', id));
}
