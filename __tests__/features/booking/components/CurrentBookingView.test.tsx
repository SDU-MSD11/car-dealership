import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';
import { useEffect } from 'react';
import type { Booking } from '@/utils/api';
import { CurrentBookingView, useBookingStore } from '@/features/booking';
import * as directions from '@/features/booking/utils/directions';
import { useAuthStore } from '@/store/useAuthStore';

const zoneB = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 55.68, longitude: 12.57 };
const make = (over: Partial<Booking> = {}, fuel = 'petrol') =>
  ({
    id: 'b1', number: 'RK-20418', status: 'active',
    car: { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', illustration: 'blue', fuel },
    pickupZone: zoneB, dropoffZone: zoneB, days: 3, pricePerDay: 349,
    pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(), returnAt: new Date(2026, 11, 20, 18, 0).toISOString(),
    ...over,
  }) as unknown as Booking;
const loadCurrent = jest.fn();

const setNow = (d: Date) =>
  jest.useFakeTimers({ now: d, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] });

describe('CurrentBookingView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    loadCurrent.mockResolvedValue(null);
    (useFocusEffect as jest.Mock).mockImplementation((cb: () => void) => {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(cb, [cb]);
    });
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: make(), status: 'ready', error: null, loadCurrent });
    setNow(new Date(2026, 11, 20, 16, 40));
  });
  afterEach(() => {
    jest.useRealTimers();
    (useFocusEffect as jest.Mock).mockReset();
    jest.restoreAllMocks();
  });

  it('shows progress, the return time and the time left on the return day', () => {
    render(<CurrentBookingView />);
    expect(screen.getByText('Current booking')).toBeTruthy();
    expect(screen.getByText('Plate DK 42 817')).toBeTruthy();
    expect(screen.getByText('Picked up')).toBeTruthy();
    expect(screen.getByText('Fri 18 Dec, 10:00')).toBeTruthy();
    expect(screen.getByText('Today, 18:00')).toBeTruthy();
    expect(screen.getByTestId('time-left').props.children).toBe('1 hour 20 min left');
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBeGreaterThan(90);
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
  });

  it('updates the time left as time passes', () => {
    render(<CurrentBookingView />);
    act(() => {
      jest.setSystemTime(new Date(2026, 11, 20, 17, 30));
      jest.advanceTimersByTime(31000);
    });
    expect(screen.getByTestId('time-left').props.children).toBe('30 min left');
  });

  it('refreshes the booking when it gets focus', () => {
    render(<CurrentBookingView />);
    expect(loadCurrent).toHaveBeenCalled();
  });

  it('shows an upcoming booking before pick-up', () => {
    setNow(new Date(2026, 11, 18, 8, 0));
    render(<CurrentBookingView />);
    expect(screen.getByText('Pick-up')).toBeTruthy();
    expect(screen.getByTestId('time-left').props.children).toBe('Starts in 2 hours');
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(0);
    expect(screen.getByText('You can end this booking early with Start return.')).toBeTruthy();
  });

  it('shows an overdue booking in warning style with the late price', () => {
    setNow(new Date(2026, 11, 20, 18, 10));
    render(<CurrentBookingView />);
    expect(screen.getByTestId('time-left').props.children).toBe('Overdue by 10 min');
    expect(screen.getByText(/Each started extra day costs 349 kr/)).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(100);
  });

  it('asks to charge an electric car instead of filling the tank', () => {
    useBookingStore.setState({ current: make({}, 'electric') });
    render(<CurrentBookingView />);
    expect(screen.getByText('Charge the battery')).toBeTruthy();
    expect(screen.queryByText('Fill up the tank')).toBeNull();
    expect(screen.getByText('Park inside zone B')).toBeTruthy();
  });

  it('asks to fill the tank for a petrol car', () => {
    render(<CurrentBookingView />);
    expect(screen.getByText('Fill up the tank')).toBeTruthy();
  });

  it('opens the maps app for directions and reports when it can not', async () => {
    const open = jest.spyOn(directions, 'openDirections').mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    render(<CurrentBookingView />);
    await act(async () => {
      fireEvent.press(screen.getByRole('link', { name: 'Get directions to Zone B' }));
    });
    expect(open).toHaveBeenCalledWith(55.68, 12.57);
    expect(screen.queryByText('Could not open the maps app.')).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByRole('link', { name: 'Get directions to Zone B' }));
    });
    expect(screen.getByText('Could not open the maps app.')).toBeTruthy();
  });

  it('starts the return', () => {
    render(<CurrentBookingView />);
    fireEvent.press(screen.getByRole('button', { name: 'Start return' }));
    expect(router.push).toHaveBeenCalledWith('/booking/return-system');
  });

  it('shows the empty state when there is no booking', () => {
    useBookingStore.setState({ current: null });
    render(<CurrentBookingView />);
    expect(screen.getByText('No active booking')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Find a car' }));
    expect(router.navigate).toHaveBeenCalledWith('/');
  });

  it('shows the signed out state', () => {
    useAuthStore.setState({ status: 'signedOut' });
    useBookingStore.setState({ current: null });
    render(<CurrentBookingView />);
    expect(screen.getByText('Sign in to see your booking')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(router.push).toHaveBeenCalledWith('/booking/login-register?next=%2Fcurrent-booking');
  });

  it('shows loading and an error with retry', () => {
    useBookingStore.setState({ current: null, status: 'loading' });
    const view = render(<CurrentBookingView />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
    view.unmount();
    useBookingStore.setState({ status: 'error', error: 'offline' });
    render(<CurrentBookingView />);
    loadCurrent.mockClear();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(loadCurrent).toHaveBeenCalled();
  });
});
