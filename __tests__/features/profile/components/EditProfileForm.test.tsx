import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { ApiError, api } from '@/utils/api';
import type { User } from '@/utils/api';
import { EditProfileForm } from '@/features/profile';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { updateMe: jest.fn() } };
});

const mocked = api as unknown as Record<string, jest.Mock>;
const user: User = { id: 'u1', name: 'Freja Holm', email: 'freja@example.com', phone: '+45 00 00 00 00', licenceValidUntil: 2031, points: 1250 };
type Utils = ReturnType<typeof render>;
const save = async (u: Utils) => {
  await act(async () => {
    fireEvent.press(u.getByRole('button', { name: 'Save changes' }));
  });
};

describe('EditProfileForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (router.canGoBack as jest.Mock).mockReturnValue(true);
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
  });

  it('starts filled with the current details and saves changes without a password', async () => {
    mocked.updateMe.mockResolvedValue({ ...user, name: 'Freja H', phone: null, licenceValidUntil: 2033 });
    const u = render(<EditProfileForm />);
    expect(u.getByLabelText('Name').props.value).toBe('Freja Holm');
    expect(u.getByLabelText('Email').props.value).toBe('freja@example.com');
    expect(u.queryByLabelText('Current password')).toBeNull();
    fireEvent.changeText(u.getByLabelText('Name'), 'Freja H');
    fireEvent.changeText(u.getByLabelText('Phone'), '');
    fireEvent.changeText(u.getByLabelText('Driving licence valid until (year)'), '2033');
    await save(u);
    expect(mocked.updateMe).toHaveBeenCalledWith({ name: 'Freja H', phone: null, licenceValidUntil: 2033 });
    expect(useAuthStore.getState().user?.name).toBe('Freja H');
    expect(router.back).toHaveBeenCalled();
  });

  it('reveals a current password field when the email changes and requires it', async () => {
    const u = render(<EditProfileForm />);
    fireEvent.changeText(u.getByLabelText('Email'), 'new@example.com');
    expect(u.getByLabelText('Current password')).toBeTruthy();
    await save(u);
    expect(u.getByText('Enter your current password to change your email.')).toBeTruthy();
    expect(mocked.updateMe).not.toHaveBeenCalled();
  });

  it('sends the new email together with the password', async () => {
    mocked.updateMe.mockResolvedValue({ ...user, email: 'new@example.com' });
    const u = render(<EditProfileForm />);
    fireEvent.changeText(u.getByLabelText('Email'), 'new@example.com');
    fireEvent.changeText(u.getByLabelText('Current password'), 'secret-pass');
    await save(u);
    expect(mocked.updateMe).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com', currentPassword: 'secret-pass' }),
    );
  });

  it('hides the password field again when the email goes back to the original', () => {
    const u = render(<EditProfileForm />);
    fireEvent.changeText(u.getByLabelText('Email'), 'new@example.com');
    fireEvent.changeText(u.getByLabelText('Email'), 'FREJA@example.com');
    expect(u.queryByLabelText('Current password')).toBeNull();
  });

  it('shows a wrong password under the password field and stays signed in', async () => {
    mocked.updateMe.mockRejectedValue(new ApiError('INVALID_CREDENTIALS', 'x', 401));
    const u = render(<EditProfileForm />);
    fireEvent.changeText(u.getByLabelText('Email'), 'new@example.com');
    fireEvent.changeText(u.getByLabelText('Current password'), 'wrong');
    await save(u);
    expect(await u.findByText('That password is not correct.')).toBeTruthy();
    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('shows server field errors under the fields', async () => {
    mocked.updateMe.mockRejectedValue(
      new ApiError('VALIDATION_ERROR', 'Invalid', 400, { phone: 'Phone number is not valid', name: 'Name is too long' }),
    );
    const u = render(<EditProfileForm />);
    await save(u);
    expect(await u.findByText('Phone number is not valid')).toBeTruthy();
    expect(u.getByText('Name is too long')).toBeTruthy();
  });

  it('shows a taken email and network errors', async () => {
    mocked.updateMe.mockRejectedValueOnce(new ApiError('EMAIL_TAKEN', 'x', 409));
    const u = render(<EditProfileForm />);
    fireEvent.changeText(u.getByLabelText('Email'), 'new@example.com');
    fireEvent.changeText(u.getByLabelText('Current password'), 'secret-pass');
    await save(u);
    expect(await u.findByText('That email already has an account.')).toBeTruthy();
    mocked.updateMe.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'x'));
    await save(u);
    expect(await u.findByText(/can't reach the server/i)).toBeTruthy();
  });

  it('validates name, email and licence year locally', async () => {
    const u = render(<EditProfileForm />);
    fireEvent.changeText(u.getByLabelText('Name'), ' ');
    fireEvent.changeText(u.getByLabelText('Email'), 'nope');
    fireEvent.changeText(u.getByLabelText('Driving licence valid until (year)'), '12');
    await save(u);
    expect(u.getByText('Enter your name.')).toBeTruthy();
    expect(u.getByText('Enter a valid email address.')).toBeTruthy();
    expect(u.getByText(/Enter a year between/)).toBeTruthy();
    expect(mocked.updateMe).not.toHaveBeenCalled();
  });

  it('Cancel goes back', () => {
    const u = render(<EditProfileForm />);
    fireEvent.press(u.getByRole('button', { name: 'Cancel' }));
    expect(router.back).toHaveBeenCalled();
  });

  it('asks signed-out users to log in', () => {
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    const u = render(<EditProfileForm />);
    fireEvent.press(u.getByRole('button', { name: 'Log in' }));
    expect(router.push).toHaveBeenCalledWith('/profile/login-register?next=%2Fprofile%2Fedit');
  });

  it('handles a null user while signed in', () => {
    useAuthStore.setState({ user: null });
    const u = render(<EditProfileForm />);
    expect(u.getByText('Details unavailable')).toBeTruthy();
    fireEvent.press(u.getByRole('button', { name: 'Back to Profile' }));
    expect(router.back).toHaveBeenCalled();
  });
});
