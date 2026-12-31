import { reachedMilestones, unseen } from '../milestones';

describe('milestones', () => {
  it('appear once, from what has been recorded', () => {
    const reached = reachedMilestones(8, 1);
    expect(reached.map(item => item.id)).toEqual(['periods-1', 'days-7']);
    expect(unseen(reached, 'periods-1').map(item => item.id)).toEqual(['days-7']);
    expect(reachedMilestones(0, 0)).toEqual([]);
  });
});
