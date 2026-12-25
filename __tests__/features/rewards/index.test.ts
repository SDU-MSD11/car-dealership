import * as rewards from '@/features/rewards';

describe('features/rewards barrel', () => {
  it('exports the public API', () => {
    expect(rewards.RewardsView).toBeDefined();
    expect(rewards.RewardCard).toBeDefined();
    expect(rewards.formatPoints).toBeDefined();
  });
});
