import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '@/utils/api';
import type { Car } from '@/utils/api';
import { BookingFailedView } from '@/features/booking';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getCar: jest.fn() } };
});
const getCar = (api as unknown as { getCar: jest.Mock }).getCar;
const car = { id: 'c1', maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', pricePerDay: 349, illustration: 'blue' } as Car;

describe('BookingFailedView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getCar.mockResolvedValue(car);
  });

  it('explains the declined card, that nothing was charged, and what to do next', async () => {
    render(<BookingFailedView carId="c1" />);
    expect(screen.getByText('Car not booked')).toBeTruthy();
    expect(screen.getByText('Your card was declined')).toBeTruthy();
    expect(screen.getByText('You have not been charged.')).toBeTruthy();
    expect(screen.getByText('What to do next')).toBeTruthy();
    expect(screen.getByText('Check the card number and expiry date.')).toBeTruthy();
    expect(screen.getByText('Or pay with another card.')).toBeTruthy();
    expect(screen.getByText('If it fails again, call your bank or open Support.')).toBeTruthy();
    expect(await screen.findByText('Toyota Yaris')).toBeTruthy();
  });

  it('does not claim the car is held, since the server does not hold it', async () => {
    render(<BookingFailedView carId="c1" />);
    expect(await screen.findByText('349 kr per day')).toBeTruthy();
    expect(screen.queryByText(/Held for you/)).toBeNull();
  });

  it('"Change card" returns to the booking with the card sheet open', async () => {
    render(<BookingFailedView carId="c1" />);
    await screen.findByText('Toyota Yaris');
    fireEvent.press(screen.getByRole('button', { name: 'Change card' }));
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/home/booking-details', params: { carId: 'c1', sheet: 'card' } });
  });

  it('"Choose another car" goes home', async () => {
    render(<BookingFailedView carId="c1" />);
    await screen.findByText('Toyota Yaris');
    fireEvent.press(screen.getByRole('button', { name: 'Choose another car' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('still works without a car id or when the car can not load', async () => {
    getCar.mockRejectedValue(new Error('x'));
    render(<BookingFailedView />);
    await act(async () => undefined);
    expect(screen.getByText('Your card was declined')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Change card' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });
});
