import { getGentleMode, saveGentleMode } from '../gentleModeRepository';
describe('Gentle Mode preference', () => {
  const db = { getFirstAsync: jest.fn(), runAsync: jest.fn().mockResolvedValue({ changes: 1 }) } as any;
  beforeEach(() => jest.clearAllMocks());
  it('defaults off', async () => { db.getFirstAsync.mockResolvedValueOnce(null); await expect(getGentleMode(db)).resolves.toBe(false); });
  it('loads the saved preference', async () => { db.getFirstAsync.mockResolvedValueOnce({ value: 'enabled' }); await expect(getGentleMode(db)).resolves.toBe(true); });
  it('persists on/off locally', async () => {
    await saveGentleMode(db, true);
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('ON CONFLICT(key) DO UPDATE'), 'gentle_mode', 'enabled', expect.any(String));
    await saveGentleMode(db, false);
    expect(db.runAsync).toHaveBeenLastCalledWith(expect.stringContaining('ON CONFLICT(key) DO UPDATE'), 'gentle_mode', 'disabled', expect.any(String));
  });
});
