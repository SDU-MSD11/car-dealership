import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { ApiError, api } from '@/utils/api';
import type { RewardsResponse, User } from '@/utils/api';
import { RewardsView } from '@/features/rewards';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getRewards: jest.fn(), redeemReward: jest.fn() } };
});
jest.mock('@/features/cars', () => ({ CarIllustration: () => null }));

const mocked = api as unknown as Record<string, jest.Mock>;
const user: User = { id: 'u1', name: 'Freja Holm', email: 'freja@example.com', phone: null, licenceValidUntil: 2031, points: 1000 };
const response: RewardsResponse = {
  points: 1250,
  rewards: [
    { id: 'r1', kind: 'discount50', title: '50 kr off', subtitle: 'Your next booking', cost: 300, illustration: 'tag' },
    { id: 'r2', kind: 'biggerCar', title: 'Bigger car', subtitle: 'Same price, one booking', cost: 600, illustration: 'white' },
    { id: 'r3', kind: 'freeDay', title: 'Free day', subtitle: 'In a small car', cost: 1000, illustration: 'dark' },
  ],
  available: [{ id: 'a1', kind: 'freeDay', title: 'Free day' }],
};

describe('RewardsView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (router.canGoBack as jest.Mock).mockReturnValue(true);
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
    mocked.getRewards.mockResolvedValue(response);
  });

  it('shows the points from the API, the rewards and reflects the points in the auth store', async () => {
    const { findByText, getByText, getByRole } = render(<RewardsView />);
    expect(await findByText('1,250')).toBeTruthy();
    expect(getByText('Your points')).toBeTruthy();
    expect(getByText('50 kr off')).toBeTruthy();
    expect(getByRole('button', { name: 'Use 300 points' })).toBeTruthy();
    expect(getByRole('button', { name: 'Use 1,000 points' })).toBeTruthy();
    expect(useAuthStore.getState().user?.points).toBe(1250);
  });

  it('does not flash the previous account\'s points after logout and a new login', async () => {
    const { findByText, queryByText, getByText } = render(<RewardsView />);
    await findByText('1,250');
    await act(async () => {
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    });
    expect(queryByText('1,250')).toBeNull();
    let resolve: (r: RewardsResponse) => void = () => undefined;
    mocked.getRewards.mockReturnValue(new Promise<RewardsResponse>((r) => (resolve = r)));
    await act(async () => {
      useAuthStore.setState({ status: 'signedIn', token: 't2', user: { ...user, id: 'u2' } });
    });
    expect(queryByText('1,250')).toBeNull();
    expect(getByText('Loading your rewards')).toBeTruthy();
    await act(async () => resolve({ ...response, points: 40 }));
    expect(await findByText('40')).toBeTruthy();
  });

  it('drops the previous points when the account changes without a signed-out step', async () => {
    const { findByText, queryByText } = render(<RewardsView />);
    await findByText('1,250');
    mocked.getRewards.mockReturnValue(new Promise(() => undefined));
    await act(async () => {
      useAuthStore.setState({ user: { ...user, id: 'u2' } });
    });
    expect(queryByText('1,250')).toBeNull();
  });

  it('lists the already redeemed rewards that apply to the next booking', async () => {
    const { findByText, getByTestId } = render(<RewardsView />);
    await findByText('1,250');
    expect(getByTestId('redeemed-rewards')).toBeTruthy();
    expect(await findByText('Applied to your next booking')).toBeTruthy();
  });

  it('disables rewards that cost more than the balance', async () => {
    mocked.getRewards.mockResolvedValue({ ...response, points: 350, available: [] });
    const { findByText, getByRole, getByText, queryByTestId } = render(<RewardsView />);
    await findByText('350');
    expect(getByRole('button', { name: 'Use 300 points' }).props.accessibilityState.disabled).toBe(false);
    expect(getByRole('button', { name: 'Use 600 points' }).props.accessibilityState.disabled).toBe(true);
    expect(getByRole('button', { name: 'Use 1,000 points' }).props.accessibilityState.disabled).toBe(true);
    expect(getByText('You need 250 more points')).toBeTruthy();
    expect(queryByTestId('redeemed-rewards')).toBeNull();
  });

  it('asks for confirmation before spending and then updates points everywhere', async () => {
    mocked.redeemReward.mockResolvedValue({ points: 950, available: [...response.available, { id: 'a2', kind: 'discount50', title: '50 kr off' }] });
    const { findByText, getByRole, getByText, getAllByText, queryByText } = render(<RewardsView />);
    await findByText('1,250');
    fireEvent.press(getByRole('button', { name: 'Use 300 points' }));
    expect(getByText('Use 300 points?')).toBeTruthy();
    expect(getByText(/You will have 950 points left/)).toBeTruthy();
    expect(mocked.redeemReward).not.toHaveBeenCalled();

    fireEvent.press(getByRole('button', { name: 'Cancel' }));
    expect(queryByText('Use 300 points?')).toBeNull();
    expect(mocked.redeemReward).not.toHaveBeenCalled();

    fireEvent.press(getByRole('button', { name: 'Use 300 points' }));
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Use points' }));
    });
    expect(mocked.redeemReward).toHaveBeenCalledWith('r1');
    await waitFor(() => expect(queryByText('Use 300 points?')).toBeNull());
    expect(getByText('950')).toBeTruthy();
    expect(useAuthStore.getState().user?.points).toBe(950);
    expect(getAllByText('50 kr off')).toHaveLength(2);
  });

  it('shows an error and reloads when the server says there are not enough points', async () => {
    mocked.redeemReward.mockRejectedValue(new ApiError('NOT_ENOUGH_POINTS', 'x', 409));
    const { findByText, getByRole } = render(<RewardsView />);
    await findByText('1,250');
    fireEvent.press(getByRole('button', { name: 'Use 600 points' }));
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Use points' }));
    });
    expect(await findByText("You don't have enough points for this reward.")).toBeTruthy();
    await waitFor(() => expect(mocked.getRewards).toHaveBeenCalledTimes(2));
  });

  it('shows other errors in the sheet and keeps the points', async () => {
    mocked.redeemReward.mockRejectedValue(new ApiError('NETWORK_ERROR', 'x'));
    const { findByText, getByRole } = render(<RewardsView />);
    await findByText('1,250');
    fireEvent.press(getByRole('button', { name: 'Use 300 points' }));
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Use points' }));
    });
    expect(await findByText(/can't reach the server/i)).toBeTruthy();
    expect(useAuthStore.getState().user?.points).toBe(1250);
  });

  it('shows an error with retry when loading fails', async () => {
    mocked.getRewards.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'x')).mockResolvedValueOnce(response);
    const { findByText, getByRole } = render(<RewardsView />);
    expect(await findByText(/can't reach the server/i)).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByRole('button', { name: /try again|retry/i }));
    });
    expect(await findByText('1,250')).toBeTruthy();
  });

  it('shows an empty state when there are no rewards', async () => {
    mocked.getRewards.mockResolvedValue({ points: 5, rewards: [], available: [] });
    const { findByText } = render(<RewardsView />);
    expect(await findByText('No rewards right now')).toBeTruthy();
  });

  it('asks signed-out users to log in and does not call the API', async () => {
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    const { getByText, getByRole } = render(<RewardsView />);
    await act(async () => {});
    expect(getByText('Log in to see your rewards')).toBeTruthy();
    expect(mocked.getRewards).not.toHaveBeenCalled();
    fireEvent.press(getByRole('button', { name: 'Log in' }));
    expect(router.push).toHaveBeenCalledWith('/profile/login-register?next=%2Fprofile%2Frewards');
  });

  it('Back to Profile goes back', async () => {
    const { findByText, getByRole } = render(<RewardsView />);
    await findByText('1,250');
    fireEvent.press(getByRole('button', { name: 'Back to Profile' }));
    expect(router.back).toHaveBeenCalled();
  });
});
