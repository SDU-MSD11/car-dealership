import { render } from '@testing-library/react-native';
import { LoadingState } from '@/components/ui/LoadingState';

describe('LoadingState', () => {
  it('shows a spinner and label', () => {
    const { getByText, getByRole } = render(<LoadingState />);
    expect(getByText('Loading...')).toBeTruthy();
    expect(getByRole('progressbar')).toBeTruthy();
  });

  it('accepts a custom label', () => {
    const { getByText } = render(<LoadingState label="Finding cars" className="flex-1" />);
    expect(getByText('Finding cars')).toBeTruthy();
  });
});
