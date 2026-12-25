import { render } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import BookingLayout, { unstable_settings } from '@/app/(main)/(booking)/_layout';

jest.mock('expo-router');

describe('BookingLayout', () => {
  it('is a stack without native headers', () => {
    render(<BookingLayout />);

    expect((Stack as unknown as jest.Mock).mock.calls[0][0].screenOptions).toEqual({ headerShown: false });
  });

  it('pins the initial route to the current booking', () => {
    expect(unstable_settings).toMatchObject({ anchor: 'current-booking', initialRouteName: 'current-booking' });
  });
});
