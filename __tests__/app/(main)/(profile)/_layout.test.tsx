import { render } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import ProfileLayout, { unstable_settings } from '@/app/(main)/(profile)/_layout';

jest.mock('expo-router');

describe('ProfileLayout', () => {
  it('is a stack without native headers', () => {
    render(<ProfileLayout />);

    expect((Stack as unknown as jest.Mock).mock.calls[0][0].screenOptions).toEqual({ headerShown: false });
  });

  it('pins the root route so a deep link or a tab switch still gives a correct Back', () => {
    expect(unstable_settings).toMatchObject({ anchor: 'profile', initialRouteName: 'profile' });
  });
});
