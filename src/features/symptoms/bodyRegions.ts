export type Side = 'front' | 'back';
export interface Region { id: string; label: string; side: Side; x: number; y: number }

/** Positions are on a 200 × 360 figure. */
export const REGIONS: Region[] = [
  { id: 'head', label: 'Head', side: 'front', x: 100, y: 34 },
  { id: 'chest', label: 'Chest', side: 'front', x: 100, y: 112 },
  { id: 'stomach', label: 'Stomach', side: 'front', x: 100, y: 152 },
  { id: 'lower_belly', label: 'Lower belly', side: 'front', x: 100, y: 188 },
  { id: 'arms', label: 'Arms', side: 'front', x: 48, y: 150 },
  { id: 'thighs', label: 'Thighs', side: 'front', x: 80, y: 240 },
  { id: 'neck', label: 'Neck and shoulders', side: 'back', x: 100, y: 76 },
  { id: 'upper_back', label: 'Upper back', side: 'back', x: 100, y: 118 },
  { id: 'lower_back', label: 'Lower back', side: 'back', x: 100, y: 176 },
  { id: 'hips', label: 'Hips', side: 'back', x: 100, y: 208 },
  { id: 'legs', label: 'Legs', side: 'back', x: 118, y: 280 },
];
export const regionLabel = (id: string | null) => REGIONS.find(region => region.id === id)?.label ?? null;
