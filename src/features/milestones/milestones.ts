export interface Milestone { id: string; title: string }

/** Counts what she has recorded. Deliberately no streaks: a missed day loses nothing. */
export function reachedMilestones(checkInDays: number, periods: number): Milestone[] {
  return [
    ...[1, 3, 6].filter(n => periods >= n).map(n => ({ id: `periods-${n}`, title: n === 1 ? 'Your first period is recorded' : `${n} periods recorded` })),
    ...[7, 30, 100].filter(n => checkInDays >= n).map(n => ({ id: `days-${n}`, title: `${n} days of check-ins` })),
  ];
}

export function unseen(reached: Milestone[], stored: string | null): Milestone[] {
  const seen = new Set((stored ?? '').split(','));
  return reached.filter(item => !seen.has(item.id));
}
