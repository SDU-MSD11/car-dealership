import { render } from '@testing-library/react-native';
import ProfileScreen from '@/app/(main)/(profile)/profile';

jest.mock('@/features/profile', () => ({ ProfileView: () => {
  const { Text } = require('react-native');
  return <Text>ProfileView rendered</Text>;
} }));

describe('ProfileScreen', () => {
  it('renders the ProfileView', () => {
    const { getByText } = render(<ProfileScreen />);
    expect(getByText('ProfileView rendered')).toBeTruthy();
  });
});
