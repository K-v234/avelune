/** Strict YYYY-MM-DD helpers that avoid local-time and DST date arithmetic. */
export type LocalDate = `${number}-${number}-${number}`;

export function parseLocalDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Date must use YYYY-MM-DD format.');
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error('Date is not a valid calendar date.');
  }
  return parsed;
}

export function toLocalDate(date: Date): LocalDate {
  if (Number.isNaN(date.getTime())) throw new Error('Invalid date.');
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` as LocalDate;
}

export function addDays(value: string, amount: number): LocalDate {
  if (!Number.isInteger(amount)) throw new Error('Day offset must be an integer.');
  const date = parseLocalDate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}` as LocalDate;
}

export function daysBetween(start: string, end: string): number {
  return Math.round((parseLocalDate(end).getTime() - parseLocalDate(start).getTime()) / 86400000);
}
