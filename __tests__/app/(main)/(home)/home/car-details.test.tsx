import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CARS, makeCar } from '../../../../../__mocks__/carFixtures';
import CarDetailsScreen from '@/app/(main)/(home)/home/car-details';
import { useBookingStore } from '@/features/booking';
import { useCarStore } from '@/features/cars';
import { useAuthStore } from '@/store/useAuthStore';
import { ApiError, api } from '@/utils/api';

let getCar: jest.SpyInstance;
let listCars: jest.SpyInstance;

const renderScreen = async () => {
  const utils = render(<CarDetailsScreen />);
  await act(async () => {});
  return utils;
};

describe('CarDetailsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'c1' });
    getCar = jest.spyOn(api, 'getCar').mockResolvedValue(CARS[0]);
    listCars = jest.spyOn(api, 'listCars').mockResolvedValue(CARS);
    useCarStore.setState({ coords: null });
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    useBookingStore.setState({ current: null, draft: { carId: null, pickupAt: null, returnAt: null, dropoffZoneId: null, cardId: null } });
  });

  afterEach(() => {
    getCar.mockRestore();
    listCars.mockRestore();
  });

  it('shows step 1 of 3, the car, its specs, what is included and the price line', async () => {
    const { getByText } = await renderScreen();

    expect(getByText('Car details')).toBeTruthy();
    expect(getByText('Step 1 of 3')).toBeTruthy();
    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('5 seats')).toBeTruthy();
    expect(getByText('Manual')).toBeTruthy();
    expect(getByText('Petrol')).toBeTruthy();
    expect(getByText('2 large bags')).toBeTruthy();
    expect(getByText('Included in the price')).toBeTruthy();
    expect(getByText('Insurance for damage and theft')).toBeTruthy();
    expect(getByText(/349 kr/)).toBeTruthy();
    expect(getByText('3 min walk away')).toBeTruthy();
    expect(getByText('Back')).toBeTruthy();
    expect(getByText('Choose this car')).toBeTruthy();
  });

  it('asks the API for this car with the user location', async () => {
    useCarStore.setState({ coords: { lat: 55.7, lng: 12.6 } });
    await renderScreen();
    expect(getCar).toHaveBeenCalledWith('c1', { lat: 55.7, lng: 12.6 });
  });

  it('sends a signed-out user to login with the car and where to continue', async () => {
    const { getByText } = await renderScreen();

    fireEvent.press(getByText('Choose this car'));

    expect(useBookingStore.getState().draft.carId).toBe('c1');
    expect(router.push).toHaveBeenCalledWith(
      `/home/login-register?carId=c1&next=${encodeURIComponent('/home/booking-details?carId=c1')}`,
    );
  });

  it('sends a signed-in user straight to booking details', async () => {
    useAuthStore.setState({ status: 'signedIn' });
    const { getByText } = await renderScreen();

    fireEvent.press(getByText('Choose this car'));

    expect(useBookingStore.getState().draft.carId).toBe('c1');
    expect(router.push).toHaveBeenCalledWith('/home/booking-details?carId=c1');
  });

  it('starts a clean draft for another car instead of inheriting the previous car\'s choices', async () => {
    useAuthStore.setState({ status: 'signedIn' });
    useBookingStore.setState({
      draft: {
        carId: 'other',
        pickupAt: new Date(Date.now() + 86400000).toISOString(),
        returnAt: new Date(Date.now() + 3 * 86400000).toISOString(),
        dropoffZoneId: 'zone-x',
        cardId: 'card-x',
      },
    });
    const { getByText } = await renderScreen();

    fireEvent.press(getByText('Choose this car'));

    expect(useBookingStore.getState().draft).toEqual({ carId: 'c1', pickupAt: null, returnAt: null, dropoffZoneId: null, cardId: null });
  });

  it('keeps the draft when choosing the same car again', async () => {
    useAuthStore.setState({ status: 'signedIn' });
    const draft = { carId: 'c1', pickupAt: new Date(Date.now() + 86400000).toISOString(), returnAt: new Date(Date.now() + 3 * 86400000).toISOString(), dropoffZoneId: 'zone-x', cardId: 'card-x' };
    useBookingStore.setState({ draft });
    const { getByText } = await renderScreen();
    fireEvent.press(getByText('Choose this car'));
    expect(useBookingStore.getState().draft).toEqual(draft);
  });

  it('goes back', async () => {
    const { getByText } = await renderScreen();
    fireEvent.press(getByText('Back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('shows not found for an unknown car', async () => {
    getCar.mockRejectedValue(new ApiError('NOT_FOUND', 'Car not found', 404));
    const { getByText } = await renderScreen();
    expect(getByText('Car not found')).toBeTruthy();
    fireEvent.press(getByText('Back to cars'));
    expect(router.back).toHaveBeenCalled();
  });

  it('shows not found when there is no id', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    const { getByText } = await renderScreen();
    expect(getByText('Car not found')).toBeTruthy();
    expect(getCar).not.toHaveBeenCalled();
  });

  it('shows a load error with a working retry', async () => {
    getCar.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline'));
    const { getByText, queryByText } = await renderScreen();
    expect(getByText('Could not load this car')).toBeTruthy();
    expect(queryByText('Choose this car')).toBeNull();

    fireEvent.press(getByText('Try again'));

    await waitFor(() => expect(getByText('Choose this car')).toBeTruthy());
  });

  it('blocks booking a car that is already booked', async () => {
    listCars.mockResolvedValue(CARS.slice(1));
    const { getByText, getByLabelText } = await renderScreen();

    expect(getByText('This car is already booked')).toBeTruthy();
    expect(getByLabelText('Choose this car').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(getByText('Choose this car'));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('blocks booking the car the user already has booked', async () => {
    useBookingStore.setState({ current: { id: 'b1', car: makeCar() } as never });
    const { getByText } = await renderScreen();
    expect(getByText('This car is already booked')).toBeTruthy();
  });

  it('still works when the availability check fails', async () => {
    listCars.mockRejectedValue(new Error('offline'));
    const { queryByText } = await renderScreen();
    expect(queryByText('This car is already booked')).toBeNull();
  });
});
