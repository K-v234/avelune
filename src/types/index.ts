export type CyclePhase = 'menstrual' | 'follicular' | 'ovulatory_estimate' | 'luteal_estimate' | 'unknown';
export type LocalDate = `${number}-${number}-${number}`;
export interface Profile { id: 1; displayName: string | null; createdAt: string; }