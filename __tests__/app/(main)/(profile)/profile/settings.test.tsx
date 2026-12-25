import { render } from '@testing-library/react-native';
import SettingsScreen from '@/app/(main)/(profile)/profile/settings';

jest.mock('@/features/settings', () => ({ SettingsView: () => {
  const { Text } = require('react-native');
  return <Text>SettingsView rendered</Text>;
} }));

describe('SettingsScreen', () => {
  it('renders the SettingsView', () => {
    const { getByText } = render(<SettingsScreen />);
    expect(getByText('SettingsView rendered')).toBeTruthy();
  });
});
