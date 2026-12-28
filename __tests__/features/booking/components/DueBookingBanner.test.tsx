import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { Booking } from '@/utils/api';
import { DueBookingBanner, useBookingStore } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';
import { DEFAULT_SETTINGS, usePreferencesStore } from '@/store/usePreferencesStore';

const car = { maker: 'Toyota', model: 'Yaris', illustration: 'blue' };
const make = (returnAt: Date) =>
  ({ id: 'b1', status: 'active', car, pickupAt: new Date(2026, 11, 16, 10).toISOString(), returnAt: returnAt.toISOString() }) as unknown as Booking;

describe('DueBookingBanner', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 16, 40) });
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, returnReminders: true } });
    useBookingStore.setState({ current: null, status: 'ready' });
  });
  afterEach(() => jest.useRealTimers());

  it('renders nothing when no booking is due', () => {
    useBookingStore.setState({ current: make(new Date(2026, 11, 20, 18)) });
    const { toJSON } = render(<DueBookingBanner />);
    expect(toJSON()).toBeNull();
  });

  it('shows "Due today" with the car and a View booking button', () => {
    useBookingStore.setState({ current: make(new Date(2026, 11, 18, 18)) });
    render(<DueBookingBanner />);
    expect(screen.getByText('Due today, 18:00')).toBeTruthy();
    expect(screen.getByText('Your Toyota Yaris')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'View booking' }));
    expect(router.navigate).toHaveBeenCalledWith('/current-booking');
  });

  it('says overdue when the return time has passed', () => {
    useBookingStore.setState({ current: make(new Date(2026, 11, 18, 15)) });
    render(<DueBookingBanner />);
    expect(screen.getByText('Overdue, was due 15:00')).toBeTruthy();
  });

  it('names the day when overdue since an earlier day', () => {
    useBookingStore.setState({ current: make(new Date(2026, 11, 17, 18)) });
    render(<DueBookingBanner />);
    expect(screen.getByText('Overdue since Thu 17 Dec, 18:00')).toBeTruthy();
  });

  it('never cuts the overdue date or the car name (extra large text)', () => {
    useBookingStore.setState({ current: make(new Date(2026, 11, 17, 18)) });
    render(<DueBookingBanner />);
    expect(screen.getByText('Overdue since Thu 17 Dec, 18:00').props.numberOfLines).toBeUndefined();
    expect(screen.getByText('Your Toyota Yaris').props.numberOfLines).toBeUndefined();
  });

  it('is hidden when return reminders are off', () => {
    usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, returnReminders: false } });
    useBookingStore.setState({ current: make(new Date(2026, 11, 18, 18)) });
    expect(render(<DueBookingBanner />).toJSON()).toBeNull();
  });
});
