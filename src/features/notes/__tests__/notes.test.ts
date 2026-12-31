import { pickNote, type LoveNote } from '../notes';

const note = (id: string, when: LoveNote['when'], date: string | null = null): LoveNote => ({ id, text: id, when, date });
const notes = [note('any', 'any'), note('period', 'period'), note('birthday', 'date', '2027-01-05')];

describe('pickNote', () => {
  it('prefers the note for that date', () => expect(pickNote(notes, '2027-01-05', true)?.id).toBe('birthday'));
  it('uses period notes during a period', () => expect(pickNote(notes, '2027-01-06', true)?.id).toBe('period'));
  it('falls back to everyday notes', () => expect(pickNote(notes, '2027-01-06', false)?.id).toBe('any'));
  it('never shows a dated note early', () => expect(pickNote([notes[2]], '2027-01-04', false)).toBeNull());
});
