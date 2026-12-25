import { render } from '@testing-library/react-native';
import SupportScreen from '@/app/(main)/support';

jest.mock('@/features/support', () => ({ SupportForm: () => {
  const { Text } = require('react-native');
  return <Text>SupportForm rendered</Text>;
} }));

describe('SupportScreen', () => {
  it('renders the SupportForm', () => {
    const { getByText } = render(<SupportScreen />);
    expect(getByText('SupportForm rendered')).toBeTruthy();
  });
});
