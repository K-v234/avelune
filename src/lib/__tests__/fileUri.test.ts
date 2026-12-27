import { toFileUri } from '../fileUri';

describe('toFileUri', () => {
  it('turns a database path into an absolute file URI', () => {
    expect(toFileUri('/data/user/0/app/files/SQLite/avelune.db')).toBe('file:///data/user/0/app/files/SQLite/avelune.db');
  });
  it('leaves an existing URI unchanged', () => {
    expect(toFileUri('file:///data/a%20b.db')).toBe('file:///data/a%20b.db');
  });
});
