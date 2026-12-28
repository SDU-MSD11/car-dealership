import { render } from '@testing-library/react-native';
import ProfileLogin from '@/app/(main)/(profile)/profile/login-register';
import { LoginRegisterRoute } from '@/features/auth';

jest.mock('@/features/auth', () => {
  const { Text } = require('react-native');
  return { LoginRegisterRoute: jest.fn(() => <Text>LoginRegisterRoute rendered</Text>) };
});

describe('ProfileLogin (profile stack)', () => {
  it('renders the shared login route', () => {
    const { getByText } = render(<ProfileLogin />);
    expect(getByText('LoginRegisterRoute rendered')).toBeTruthy();
    expect(LoginRegisterRoute).toHaveBeenCalled();
  });

  it('is the shared route itself, so it receives the router params like the other stacks', () => {
    expect(ProfileLogin).toBe(LoginRegisterRoute);
  });
});
