import { render } from '@testing-library/react-native';
import BookingLogin from '@/app/(main)/(booking)/booking/login-register';
import { LoginRegisterRoute } from '@/features/auth';

jest.mock('@/features/auth', () => {
  const { Text } = require('react-native');
  return { LoginRegisterRoute: jest.fn(() => <Text>LoginRegisterRoute rendered</Text>) };
});

describe('BookingLogin (booking stack)', () => {
  it('renders the shared login route', () => {
    const { getByText } = render(<BookingLogin />);
    expect(getByText('LoginRegisterRoute rendered')).toBeTruthy();
    expect(LoginRegisterRoute).toHaveBeenCalled();
  });

  it('is the shared route itself, so it receives the router params like the other stacks', () => {
    expect(BookingLogin).toBe(LoginRegisterRoute);
  });
});
