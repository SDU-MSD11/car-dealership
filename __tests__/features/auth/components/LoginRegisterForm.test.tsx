import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import * as expoRouter from 'expo-router';
import { router } from 'expo-router';
import { ApiError, api } from '@/utils/api';
import type { Car, User } from '@/utils/api';
import { LoginRegisterForm, RESET_NOTICE } from '@/features/auth';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return {
    ...actual,
    api: {
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      getCar: jest.fn(),
      forgotPassword: jest.fn(),
      resetPassword: jest.fn(),
    },
  };
});
jest.mock('@/features/cars', () => ({
  CarSummaryCard: ({ car, subtitle, layout }: { car: { maker: string; model: string }; subtitle: string; layout?: string }) => {
    const { Text: T } = require('react-native');
    return <T>{`CAR ${car.maker} ${car.model} | ${subtitle} | ${layout}`}</T>;
  },
}));

const { navigation } = expoRouter as unknown as { navigation: { getState: jest.Mock } };
const mocked = api as unknown as Record<string, jest.Mock>;
const user: User = { id: 'u1', name: 'Freja Holm', email: 'freja@example.com', phone: null, licenceValidUntil: 2031, points: 10 };
const car = { id: '7', maker: 'Toyota', model: 'Yaris', pricePerDay: 349, illustration: 'blue' } as Car;

const fill = (utils: ReturnType<typeof render>, label: string, value: string) => fireEvent.changeText(utils.getByLabelText(label), value);
const press = async (utils: ReturnType<typeof render>, name: string) => {
  await act(async () => {
    fireEvent.press(utils.getByRole('button', { name }));
  });
};
const logIn = async (utils: ReturnType<typeof render>, email = 'freja@example.com', password = 'secret-pass') => {
  fill(utils, 'Email', email);
  fill(utils, 'Password', password);
  await press(utils, 'Log in');
};

describe('LoginRegisterForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (router.canGoBack as jest.Mock).mockReturnValue(true);
    mocked.getCar.mockResolvedValue(car);
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
  });

  it('shows "Log in to book", step 2 of 3 and the stacked car card when there is a carId', async () => {
    const utils = render(<LoginRegisterForm carId="7" />);
    expect(utils.getByText('Log in to book')).toBeTruthy();
    expect(utils.getByText('Step 2 of 3')).toBeTruthy();
    expect(await utils.findByText('CAR Toyota Yaris | 349 kr per day | stacked')).toBeTruthy();
    expect(mocked.getCar).toHaveBeenCalledWith('7');
  });

  it('is plain "Log in" without steps or car when there is no carId', () => {
    const utils = render(<LoginRegisterForm />);
    expect(utils.getByRole('header', { name: 'Log in' })).toBeTruthy();
    expect(utils.queryByText(/Step \d of 3/)).toBeNull();
    expect(mocked.getCar).not.toHaveBeenCalled();
    expect(utils.queryByText(/^CAR /)).toBeNull();
  });

  it('uses the right keyboard and autocomplete hints and never echoes the password', () => {
    const utils = render(<LoginRegisterForm />);
    const email = utils.getByLabelText('Email');
    expect(email.props).toMatchObject({ keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email', textContentType: 'emailAddress' });
    const password = utils.getByLabelText('Password');
    expect(password.props).toMatchObject({ autoComplete: 'current-password', textContentType: 'password', secureTextEntry: true });
  });

  it('logs in and replaces the screen with a safe `next`', async () => {
    mocked.login.mockResolvedValue({ token: 't', user });
    const utils = render(<LoginRegisterForm next="/profile/rewards" />);
    await logIn(utils);
    expect(mocked.login).toHaveBeenCalledWith({ email: 'freja@example.com', password: 'secret-pass' });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/profile/rewards'));
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('ignores an external `next` and continues the booking at step 3', async () => {
    mocked.login.mockResolvedValue({ token: 't', user });
    const utils = render(<LoginRegisterForm carId="7" next="//evil.com" />);
    await logIn(utils);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home/booking-details?carId=7'));
  });

  it('ignores a scheme `next` and goes back when there is no car', async () => {
    mocked.login.mockResolvedValue({ token: 't', user });
    const utils = render(<LoginRegisterForm next="https://evil.com" />);
    await logIn(utils);
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows a clear message for wrong credentials and does not navigate', async () => {
    mocked.login.mockRejectedValue(new ApiError('INVALID_CREDENTIALS', 'nope', 401));
    const utils = render(<LoginRegisterForm />);
    await logIn(utils, 'freja@example.com', 'wrong-password');
    expect(await utils.findByText('The email or password is wrong.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('shows server field errors under the fields', async () => {
    mocked.login.mockRejectedValue(new ApiError('VALIDATION_ERROR', 'Invalid', 400, { email: 'Email looks wrong', password: 'Password too short' }));
    const utils = render(<LoginRegisterForm />);
    await logIn(utils);
    expect(await utils.findByText('Email looks wrong')).toBeTruthy();
    expect(utils.getByText('Password too short')).toBeTruthy();
  });

  it('shows a network error', async () => {
    mocked.login.mockRejectedValue(new ApiError('NETWORK_ERROR', 'x'));
    const utils = render(<LoginRegisterForm />);
    await logIn(utils);
    expect(await utils.findByText(/can't reach the server/i)).toBeTruthy();
  });

  it('validates before calling the server', async () => {
    const utils = render(<LoginRegisterForm />);
    await press(utils, 'Log in');
    expect(utils.getByText('Enter your email.')).toBeTruthy();
    expect(utils.getByText('Enter your password.')).toBeTruthy();
    fill(utils, 'Email', 'not-an-email');
    await press(utils, 'Log in');
    expect(utils.getByText('Enter a valid email address.')).toBeTruthy();
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it('guards against double submission', async () => {
    let resolve: (v: unknown) => void = () => undefined;
    mocked.login.mockReturnValue(new Promise((r) => (resolve = r)));
    const utils = render(<LoginRegisterForm />);
    fill(utils, 'Email', 'freja@example.com');
    fill(utils, 'Password', 'secret-pass');
    await act(async () => {
      fireEvent(utils.getByLabelText('Password'), 'submitEditing');
      fireEvent(utils.getByLabelText('Password'), 'submitEditing');
    });
    expect(mocked.login).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolve({ token: 't', user });
    });
  });

  it('submits on enter from the password field', async () => {
    mocked.login.mockResolvedValue({ token: 't', user });
    const utils = render(<LoginRegisterForm />);
    fill(utils, 'Email', 'freja@example.com');
    fill(utils, 'Password', 'secret-pass');
    await act(async () => {
      fireEvent(utils.getByLabelText('Password'), 'submitEditing');
    });
    expect(mocked.login).toHaveBeenCalledTimes(1);
  });

  it('Back goes back from the login screen', () => {
    const utils = render(<LoginRegisterForm />);
    fireEvent.press(utils.getByRole('button', { name: 'Back' }));
    expect(router.back).toHaveBeenCalled();
  });

  it('continues straight away when already signed in', async () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
    render(<LoginRegisterForm next="/profile" />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/profile'));
  });

  describe('when the screen below the login is the target', () => {
    const below = (name: string) =>
      (navigation.getState as jest.Mock).mockReturnValue({ index: 1, routes: [{ name }, { name: 'profile/login-register' }] });
    afterEach(() => (navigation.getState as jest.Mock).mockReturnValue({ index: 0, routes: [{ name: 'login-register' }] }));

    it('pops back to it instead of stacking a second copy', async () => {
      below('profile/rewards');
      mocked.login.mockResolvedValue({ token: 't', user });
      const utils = render(<LoginRegisterForm next="/profile/rewards" />);
      await logIn(utils);
      await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
      expect(router.replace).not.toHaveBeenCalled();
    });

    it('still replaces for the car flow (login must not stay below booking details)', async () => {
      below('home/booking-details');
      mocked.login.mockResolvedValue({ token: 't', user });
      const utils = render(<LoginRegisterForm carId="7" next="/home/booking-details?carId=7" />);
      await logIn(utils);
      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home/booking-details?carId=7'));
      expect(router.back).not.toHaveBeenCalled();
    });

    it('replaces when the screen below is something else', async () => {
      below('profile');
      mocked.login.mockResolvedValue({ token: 't', user });
      const utils = render(<LoginRegisterForm next="/profile/settings" />);
      await logIn(utils);
      await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/profile/settings'));
    });
  });

  it('never shows the form to a signed-in user and drops the typed password', async () => {
    mocked.login.mockResolvedValue({ token: 't', user });
    const utils = render(<LoginRegisterForm next="/profile/rewards" />);
    await logIn(utils, 'freja@example.com', 'secret-pass');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/profile/rewards'));
    expect(utils.queryByLabelText('Password')).toBeNull();
    expect(utils.queryByLabelText('Email')).toBeNull();
    expect(utils.getByTestId('login-register-redirect')).toBeTruthy();
    expect(JSON.stringify(utils.toJSON())).not.toContain('secret-pass');
    // If this screen is somehow still mounted when the session ends, the form comes back empty.
    act(() => useAuthStore.setState({ status: 'signedOut', token: null, user: null }));
    expect(utils.getByLabelText('Password').props.value).toBe('');
  });

  it('shows no form at all when opened while signed in', () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
    const utils = render(<LoginRegisterForm />);
    expect(utils.queryByLabelText('Password')).toBeNull();
    expect(utils.queryByRole('button', { name: 'Log in' })).toBeNull();
  });

  describe('register', () => {
    it('creates an account with new-password hints', async () => {
      mocked.register.mockResolvedValue({ token: 't', user });
      const utils = render(<LoginRegisterForm mode="register" />);
      expect(utils.getAllByText('Create account').length).toBeGreaterThan(0);
      expect(utils.getByLabelText('Password').props).toMatchObject({ autoComplete: 'new-password', textContentType: 'newPassword' });
      fill(utils, 'Name', 'Freja Holm');
      fill(utils, 'Email', 'freja@example.com');
      fill(utils, 'Password', 'secret-pass');
      await press(utils, 'Create account');
      expect(mocked.register).toHaveBeenCalledWith({ name: 'Freja Holm', email: 'freja@example.com', password: 'secret-pass' });
      await waitFor(() => expect(router.back).toHaveBeenCalled());
    });

    it('requires a name and an 8 character password', async () => {
      const utils = render(<LoginRegisterForm mode="register" />);
      fill(utils, 'Email', 'freja@example.com');
      fill(utils, 'Password', 'short');
      await press(utils, 'Create account');
      expect(utils.getByText('Enter your name.')).toBeTruthy();
      expect(utils.getByText('Use at least 8 characters.')).toBeTruthy();
      expect(mocked.register).not.toHaveBeenCalled();
    });

    it('explains a taken email under the email field', async () => {
      mocked.register.mockRejectedValue(new ApiError('EMAIL_TAKEN', 'taken', 409));
      const utils = render(<LoginRegisterForm mode="register" />);
      fill(utils, 'Name', 'Freja');
      fill(utils, 'Email', 'freja@example.com');
      fill(utils, 'Password', 'secret-pass');
      await press(utils, 'Create account');
      expect(await utils.findByText(/already has an account/i)).toBeTruthy();
    });

    it('can switch back to log in', () => {
      const utils = render(<LoginRegisterForm mode="register" />);
      fireEvent.press(utils.getByText('I already have an account'));
      expect(utils.getByRole('button', { name: 'Log in' })).toBeTruthy();
    });
  });

  describe('forgot and reset', () => {
    it('is honest that the code only appears in the development server log', async () => {
      mocked.forgotPassword.mockResolvedValue({ ok: true });
      const utils = render(<LoginRegisterForm />);
      fireEvent.press(utils.getByText('Forgot password?'));
      fill(utils, 'Email', 'freja@example.com');
      await press(utils, 'Send code');
      expect(mocked.forgotPassword).toHaveBeenCalledWith({ email: 'freja@example.com' });
      expect(await utils.findByText(RESET_NOTICE)).toBeTruthy();
      expect(RESET_NOTICE).toMatch(/development server's log/);
      expect(utils.getByLabelText('6-digit code')).toBeTruthy();
    });

    it('resets the password and returns to log in with a success message', async () => {
      mocked.resetPassword.mockResolvedValue(undefined);
      const utils = render(<LoginRegisterForm mode="reset" />);
      fill(utils, 'Email', 'freja@example.com');
      fill(utils, '6-digit code', '12ab34c56');
      expect(utils.getByLabelText('6-digit code').props.value).toBe('123456');
      fill(utils, 'New password', 'brand-new-pass');
      await press(utils, 'Reset password');
      expect(mocked.resetPassword).toHaveBeenCalledWith({ email: 'freja@example.com', code: '123456', password: 'brand-new-pass' });
      expect(await utils.findByText('Password changed')).toBeTruthy();
      expect(utils.getByRole('button', { name: 'Log in' })).toBeTruthy();
    });

    it('validates the code and shows server errors', async () => {
      mocked.resetPassword.mockRejectedValue(new ApiError('VALIDATION_ERROR', 'That code is wrong or has expired.', 400));
      const utils = render(<LoginRegisterForm mode="reset" />);
      fill(utils, 'Email', 'freja@example.com');
      fill(utils, 'New password', 'brand-new-pass');
      await press(utils, 'Reset password');
      expect(utils.getByText('Enter the 6-digit code.')).toBeTruthy();
      fill(utils, '6-digit code', '123456');
      await press(utils, 'Reset password');
      expect(await utils.findByText('That code is wrong or has expired.')).toBeTruthy();
    });

    it('Back returns to log in', () => {
      const utils = render(<LoginRegisterForm mode="forgot" />);
      fireEvent.press(utils.getByRole('button', { name: 'Back' }));
      expect(utils.getByRole('button', { name: 'Log in' })).toBeTruthy();
      expect(router.back).not.toHaveBeenCalled();
    });

    it('can jump from forgot to "I already have a code"', () => {
      const utils = render(<LoginRegisterForm mode="forgot" />);
      fireEvent.press(utils.getByText('I already have a code'));
      expect(utils.getByLabelText('6-digit code')).toBeTruthy();
    });
  });

  it('falls back to login for an unknown mode', () => {
    const utils = render(<LoginRegisterForm mode={'nope' as never} />);
    expect(utils.getByRole('button', { name: 'Log in' })).toBeTruthy();
    expect(Text).toBeDefined();
  });
});
