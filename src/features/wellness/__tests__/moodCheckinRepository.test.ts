import { deleteMoodCheckin, listMoodCheckinsForDate, saveMoodCheckin } from '../moodCheckinRepository';
describe('four-times-daily mood check-ins', () => {
 const db = {getAllAsync:jest.fn().mockResolvedValue([]),runAsync:jest.fn().mockResolvedValue({changes:1})} as any;
 beforeEach(()=>jest.clearAllMocks());
 it('orders a day by the four fixed slots',async()=>{await listMoodCheckinsForDate(db,'2026-01-02');expect(db.getAllAsync.mock.calls[0][0]).toContain('ORDER BY CASE slot');});
 it('upserts one entry per date and slot',async()=>{await saveMoodCheckin(db,{date:'2026-01-02',slot:'morning',mood:'good',energy:4,stress:2,note:'Fresh start'});expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('ON CONFLICT(date, slot)'),'2026-01-02','morning','good',4,2,'Fresh start',expect.any(String),expect.any(String),null);});
 it('rejects future dates, invalid mood/slot/scores',async()=>{await expect(saveMoodCheckin(db,{date:'2099-01-01',slot:'morning',mood:'good'})).rejects.toThrow('future date');await expect(saveMoodCheckin(db,{date:'2026-01-02',slot:'night',mood:'invalid' as any})).rejects.toThrow('valid mood');await expect(saveMoodCheckin(db,{date:'2026-01-02',slot:'midnight' as any,mood:'good'})).rejects.toThrow('four daily');await expect(saveMoodCheckin(db,{date:'2026-01-02',slot:'night',mood:'good',energy:7})).rejects.toThrow('Energy');});
 it('rejects overlong notes before writing',async()=>{await expect(saveMoodCheckin(db,{date:'2026-01-02',slot:'evening',mood:'okay',note:'x'.repeat(501)})).rejects.toThrow('500 characters');expect(db.runAsync).not.toHaveBeenCalled();});
 it('deletes an entry',async()=>{await deleteMoodCheckin(db,3);expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM mood_checkins WHERE id = ?',3);});
});
