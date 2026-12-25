import { fireEvent, render } from '@testing-library/react-native';
import { RewardCard, formatPoints } from '@/features/rewards';
import type { Reward } from '@/utils/api';

jest.mock('@/features/cars', () => ({
  CarIllustration: ({ variant }: { variant: string }) => {
    const { Text } = require('react-native');
    return <Text>{`car-${variant}`}</Text>;
  },
}));

const reward: Reward = { id: 'r2', kind: 'biggerCar', title: 'Bigger car', subtitle: 'Same price, one booking', cost: 600, illustration: 'white' };

describe('RewardCard', () => {
  it('formats points with a thousands separator', () => {
    expect(formatPoints(1250)).toBe('1,250');
    expect(formatPoints(300)).toBe('300');
  });

  it('shows the reward and calls onUse when affordable', () => {
    const onUse = jest.fn();
    const { getByText, getByRole, queryByText } = render(<RewardCard reward={reward} points={1250} onUse={onUse} />);
    expect(getByText('Bigger car')).toBeTruthy();
    expect(getByText('Same price, one booking')).toBeTruthy();
    expect(getByText('car-white')).toBeTruthy();
    expect(queryByText(/more points/)).toBeNull();
    fireEvent.press(getByRole('button', { name: 'Use 600 points' }));
    expect(onUse).toHaveBeenCalledWith(reward);
  });

  it('disables the button and says how many points are missing when unaffordable', () => {
    const onUse = jest.fn();
    const { getByText, getByRole } = render(<RewardCard reward={{ ...reward, cost: 1000 }} points={250} onUse={onUse} />);
    expect(getByText('You need 750 more points')).toBeTruthy();
    const button = getByRole('button', { name: 'Use 1,000 points' });
    expect(button.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(button);
    expect(onUse).not.toHaveBeenCalled();
  });

  it('is affordable at exactly the cost and disabled while busy', () => {
    const { getByRole, rerender } = render(<RewardCard reward={reward} points={600} onUse={jest.fn()} />);
    expect(getByRole('button', { name: 'Use 600 points' }).props.accessibilityState.disabled).toBe(false);
    rerender(<RewardCard reward={reward} points={600} busy onUse={jest.fn()} />);
    expect(getByRole('button', { name: 'Use 600 points' }).props.accessibilityState.disabled).toBe(true);
  });

  it('uses the tag icon instead of a car for discounts', () => {
    const { queryByText } = render(
      <RewardCard reward={{ ...reward, illustration: 'tag', title: '50 kr off', cost: 300 }} points={300} onUse={jest.fn()} />,
    );
    expect(queryByText(/^car-/)).toBeNull();
  });
});
