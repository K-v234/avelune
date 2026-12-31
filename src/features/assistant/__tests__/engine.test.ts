import { answer, keepable } from '../engine';

const none = { cycles: [], symptoms: [], wellness: [] };
const ask = (question: string, allowed: ('cycle' | 'symptoms' | 'wellness')[] = []) => answer(question, none, allowed, '2026-03-01');

describe('assistant rules', () => {
  it('puts safety before record lookups', () => {
    expect(ask('I have severe cramps').text).toContain('doctor');
    const crisis = ask('I want to die');
    expect(crisis.text).toContain('14416');
    expect(crisis.private).toBe(true);
    expect(ask('what are my safe days').text).toContain('cannot detect');
    expect(ask('which tablet for period pain').text).toContain('cannot advise');
  });
  it('never stores a crisis exchange, even on a later save', () => {
    expect(keepable([{ private: true, text: 'a' }, { text: 'b' }])).toEqual([{ text: 'b' }]);
  });
  it('asks permission before reading records', () => {
    expect(ask('When is my next period?').needs).toBe('cycle');
    expect(ask('Which symptom do I log most?').needs).toBe('symptoms');
    expect(ask('How have I been sleeping?').needs).toBe('wellness');
  });
  it('never invents an estimate without records', () => {
    expect(ask('When is my next period?', ['cycle']).text).toContain('no periods recorded');
  });
});
