import { render } from '@testing-library/react-native';
import EditProfileScreen from '@/app/(main)/(profile)/profile/edit';

jest.mock('@/features/profile', () => ({ EditProfileForm: () => {
  const { Text } = require('react-native');
  return <Text>EditProfileForm rendered</Text>;
} }));

describe('EditProfileScreen', () => {
  it('renders the EditProfileForm', () => {
    const { getByText } = render(<EditProfileScreen />);
    expect(getByText('EditProfileForm rendered')).toBeTruthy();
  });
});
