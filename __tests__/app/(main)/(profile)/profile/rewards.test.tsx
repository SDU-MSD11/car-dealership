import { render } from '@testing-library/react-native';
import RewardsScreen from '@/app/(main)/(profile)/profile/rewards';

jest.mock('@/features/rewards', () => ({ RewardsView: () => {
  const { Text } = require('react-native');
  return <Text>RewardsView rendered</Text>;
} }));

describe('RewardsScreen', () => {
  it('renders the RewardsView', () => {
    const { getByText } = render(<RewardsScreen />);
    expect(getByText('RewardsView rendered')).toBeTruthy();
  });
});
