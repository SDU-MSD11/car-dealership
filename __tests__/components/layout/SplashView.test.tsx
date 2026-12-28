import { render } from '@testing-library/react-native';
import { SplashView } from '@/components/layout/SplashView';

describe('SplashView', () => {
  it('renders the branded loading view', () => {
    const { getByTestId, getByText } = render(<SplashView />);
    expect(getByTestId('splash-view')).toBeTruthy();
    expect(getByText('Car rental')).toBeTruthy();
  });
});
