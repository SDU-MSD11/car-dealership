import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { ApiError } from '@/utils/api';
import { BookingGate } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';

const gate = (props: Partial<React.ComponentProps<typeof BookingGate>> = {}) =>
  render(
    <BookingGate title="Receipt" next="/x" {...props}>
      <Text>content</Text>
    </BookingGate>,
  );

describe('BookingGate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
  });

  it('renders the content when all is well', () => {
    gate();
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('asks signed out users to sign in and sends them to login with the return path', () => {
    useAuthStore.setState({ status: 'signedOut' });
    gate();
    expect(screen.getByText('Sign in to see your booking')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(router.push).toHaveBeenCalledWith('/booking/login-register?next=%2Fx');
  });

  it('shows loading while the session or booking loads', () => {
    useAuthStore.setState({ status: 'loading' });
    gate();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('shows loading for the data', () => {
    gate({ loading: true });
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('shows an error with retry', () => {
    const onRetry = jest.fn();
    gate({ error: new Error('x'), onRetry });
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows a not found state for a missing booking', () => {
    gate({ error: new ApiError('NOT_FOUND', 'x', 404) });
    expect(screen.getByText('Booking not found')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Go to my booking' }));
    expect(router.navigate).toHaveBeenCalledWith('/current-booking');
  });

  it('shows the empty state with a way to find a car', () => {
    gate({ empty: true });
    expect(screen.getByText('No active booking')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Find a car' }));
    expect(router.navigate).toHaveBeenCalledWith('/');
  });
});
