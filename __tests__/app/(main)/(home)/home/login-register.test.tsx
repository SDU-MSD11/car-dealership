import { render } from '@testing-library/react-native';
import HomeLogin from '@/app/(main)/(home)/home/login-register';
import ProfileLogin from '@/app/(main)/(profile)/profile/login-register';
import BookingLogin from '@/app/(main)/(booking)/booking/login-register';
import { LoginRegisterRoute } from '@/features/auth';

jest.mock('@/features/auth', () => ({
  LoginRegisterRoute: jest.fn(() => null),
}));

describe('login routes (one per tab stack, one shared screen)', () => {
  it.each([
    ['home', HomeLogin],
    ['profile', ProfileLogin],
    ['booking', BookingLogin],
  ])('the %s stack renders the shared login route', (_name, Screen) => {
    (LoginRegisterRoute as jest.Mock).mockClear();
    render(<Screen />);
    expect(LoginRegisterRoute).toHaveBeenCalledTimes(1);
  });
});
