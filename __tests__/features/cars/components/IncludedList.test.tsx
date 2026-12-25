import { render } from '@testing-library/react-native';
import { IncludedList } from '@/features/cars';

describe('IncludedList', () => {
  it('lists what is included in the price', () => {
    const { getByText } = render(<IncludedList />);
    expect(getByText('Included in the price')).toBeTruthy();
    expect(getByText('Insurance for damage and theft')).toBeTruthy();
    expect(getByText('200 km per day')).toBeTruthy();
    expect(getByText('Free to cancel until 1 hour before')).toBeTruthy();
    expect(getByText('Roadside help, day and night')).toBeTruthy();
  });
});
