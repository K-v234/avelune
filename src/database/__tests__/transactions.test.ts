import type { SQLiteDatabase } from 'expo-sqlite';
import { withDatabaseLock } from '../transactions';

describe('serialized SQLite operations', () => {
  it('runs concurrent operations one at a time for the same database handle', async () => {
    const db = {} as SQLiteDatabase;
    let active = 0;
    let maximumActive = 0;
    const order: string[] = [];
    const operation = (name: string) => withDatabaseLock(db, async () => {
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      order.push(name + ':start');
      await new Promise(resolve => setTimeout(resolve, 5));
      order.push(name + ':end');
      active -= 1;
    });
    await Promise.all([operation('first'), operation('second'), operation('third')]);
    expect(maximumActive).toBe(1);
    expect(order).toEqual([
      'first:start', 'first:end',
      'second:start', 'second:end',
      'third:start', 'third:end',
    ]);
  });
});
