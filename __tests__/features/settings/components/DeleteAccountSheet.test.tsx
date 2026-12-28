import { act, fireEvent, render } from '@testing-library/react-native';
import { ApiError, api } from '@/utils/api';
import type { User } from '@/utils/api';
import { DeleteAccountSheet } from '@/features/settings';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { deleteMe: jest.fn() } };
});

const mocked = api as unknown as Record<string, jest.Mock>;
const user: User = { id: 'u1', name: 'Freja Holm', email: 'freja@example.com', phone: null, licenceValidUntil: 2031, points: 10 };

const setup = () => {
  const onClose = jest.fn();
  const onDeleted = jest.fn();
  const u = render(<DeleteAccountSheet visible onClose={onClose} onDeleted={onDeleted} />);
  return { ...u, onClose, onDeleted };
};
const confirm = async (u: ReturnType<typeof setup>) => {
  await act(async () => {
    fireEvent.press(u.getByRole('button', { name: 'Delete account' }));
  });
};

describe('DeleteAccountSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
  });

  it('cannot be confirmed until the person ticks the explicit confirmation', async () => {
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'secret-pass');
    await confirm(u);
    expect(mocked.deleteMe).not.toHaveBeenCalled();
    expect(u.getByRole('button', { name: 'Delete account' }).props.accessibilityState.disabled).toBe(true);
  });

  it('requires a password', async () => {
    const u = setup();
    fireEvent.press(u.getByRole('checkbox'));
    await confirm(u);
    expect(u.getByText('Enter your password to confirm.')).toBeTruthy();
    expect(mocked.deleteMe).not.toHaveBeenCalled();
  });

  it('deletes the account, clears the session and reports success', async () => {
    mocked.deleteMe.mockResolvedValue(undefined);
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'secret-pass');
    fireEvent.press(u.getByRole('checkbox'));
    await confirm(u);
    expect(mocked.deleteMe).toHaveBeenCalledWith({ password: 'secret-pass' });
    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(u.onDeleted).toHaveBeenCalled();
  });

  it('shows a wrong password under the field without signing the user out', async () => {
    mocked.deleteMe.mockRejectedValue(new ApiError('INVALID_CREDENTIALS', 'x', 401));
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'wrong');
    fireEvent.press(u.getByRole('checkbox'));
    await confirm(u);
    expect(await u.findByText('That password is not correct.')).toBeTruthy();
    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(u.onDeleted).not.toHaveBeenCalled();
  });

  it('explains an active booking without signing the user out', async () => {
    mocked.deleteMe.mockRejectedValue(new ApiError('ACTIVE_BOOKING_EXISTS', 'x', 409));
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'secret-pass');
    fireEvent.press(u.getByRole('checkbox'));
    await confirm(u);
    expect(await u.findByText(/active booking\. Return the car first/i)).toBeTruthy();
    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(u.onDeleted).not.toHaveBeenCalled();
  });

  it('shows network errors and keeps the session', async () => {
    mocked.deleteMe.mockRejectedValue(new ApiError('NETWORK_ERROR', 'x'));
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'secret-pass');
    fireEvent.press(u.getByRole('checkbox'));
    await confirm(u);
    expect(await u.findByText(/can't reach the server/i)).toBeTruthy();
    expect(useAuthStore.getState().status).toBe('signedIn');
  });

  it('shows a server validation error under the password', async () => {
    mocked.deleteMe.mockRejectedValue(new ApiError('VALIDATION_ERROR', 'x', 400, { password: 'Password is required' }));
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'x');
    fireEvent.press(u.getByRole('checkbox'));
    await confirm(u);
    expect(await u.findByText('Password is required')).toBeTruthy();
  });

  it('Cancel resets and closes', () => {
    const u = setup();
    fireEvent.changeText(u.getByLabelText('Password'), 'secret-pass');
    fireEvent.press(u.getByRole('button', { name: 'Cancel' }));
    expect(u.onClose).toHaveBeenCalled();
  });
});
