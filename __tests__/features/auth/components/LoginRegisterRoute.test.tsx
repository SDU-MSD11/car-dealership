import { render } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { LoginRegisterRoute } from '@/features/auth/components/LoginRegisterRoute';

const mockForm = jest.fn((_props: unknown) => null);
jest.mock('@/features/auth/components/LoginRegisterForm', () => ({
  AUTH_MODES: ['login', 'register', 'forgot', 'reset'],
  LoginRegisterForm: (props: unknown) => mockForm(props),
}));

describe('LoginRegisterRoute', () => {
  beforeEach(() => mockForm.mockClear());

  it('passes carId, next and mode from the route params', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ carId: '7', next: '/profile', mode: 'register' });
    render(<LoginRegisterRoute />);
    expect(mockForm).toHaveBeenCalledWith({ carId: '7', next: '/profile', mode: 'register' });
  });

  it('defaults to login and ignores unknown modes', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ mode: 'bogus' });
    render(<LoginRegisterRoute />);
    expect(mockForm).toHaveBeenCalledWith({ carId: undefined, next: undefined, mode: 'login' });
  });

  it('takes the first value of repeated params', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ carId: ['1', '2'], next: ['/a', '/b'] });
    render(<LoginRegisterRoute />);
    expect(mockForm).toHaveBeenCalledWith({ carId: '1', next: '/a', mode: 'login' });
  });
});
