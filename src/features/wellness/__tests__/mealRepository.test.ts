import type { SQLiteDatabase } from 'expo-sqlite';
import { addMeal, deleteMeal, listMealsForDate } from '../mealRepository';

describe('meal journal repository', () => {
  it('trims and stores meal descriptions', async () => {
    const runAsync = jest.fn().mockResolvedValue({ changes: 1 });
    const db = { runAsync } as unknown as SQLiteDatabase;
    await addMeal(db, '2026-01-01', 'breakfast', '  Idli and sambar  ');
    expect(runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO meal_entries'), '2026-01-01', 'breakfast', 'Idli and sambar', expect.any(String), expect.any(String), null);
  });

  it('rejects blank, oversized, and future meal entries', async () => {
    const runAsync = jest.fn();
    const db = { runAsync } as unknown as SQLiteDatabase;
    await expect(addMeal(db, '2026-01-01', 'lunch', '   ')).rejects.toThrow('Describe what you ate.');
    await expect(addMeal(db, '2026-01-01', 'lunch', 'x'.repeat(241))).rejects.toThrow('240 characters or fewer.');
    await expect(addMeal(db, '2999-01-01', 'lunch', 'Rice')).rejects.toThrow('future');
    expect(runAsync).not.toHaveBeenCalled();
  });

  it('lists meals by date and validates delete ids', async () => {
    const getAllAsync = jest.fn().mockResolvedValue([]);
    const runAsync = jest.fn().mockResolvedValue({ changes: 1 });
    const db = { getAllAsync, runAsync } as unknown as SQLiteDatabase;
    await listMealsForDate(db, '2026-01-01');
    expect(getAllAsync).toHaveBeenCalledWith(expect.stringContaining('WHERE date = ?'), '2026-01-01');
    await expect(deleteMeal(db, 0)).rejects.toThrow('Invalid meal entry.');
    expect(runAsync).not.toHaveBeenCalled();
  });
});
