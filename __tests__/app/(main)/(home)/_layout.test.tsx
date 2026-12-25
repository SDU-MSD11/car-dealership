import { render } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import HomeLayout, { unstable_settings } from '@/app/(main)/(home)/_layout';

jest.mock('expo-router');

describe('HomeLayout', () => {
  it('is a stack without native headers', () => {
    render(<HomeLayout />);

    expect((Stack as unknown as jest.Mock).mock.calls[0][0].screenOptions).toEqual({ headerShown: false });
  });

  it('pins the root route so a deep link or a tab switch still gives a correct Back', () => {
    expect(unstable_settings).toMatchObject({ anchor: 'index', initialRouteName: 'index' });
  });
});
