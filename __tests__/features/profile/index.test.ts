import * as profile from '@/features/profile';

describe('features/profile barrel', () => {
  it('exports the public API', () => {
    expect(profile.ProfileView).toBeDefined();
    expect(profile.EditProfileForm).toBeDefined();
    expect(profile.ConfirmSheet).toBeDefined();
  });
});
