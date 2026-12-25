import { render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Card } from '@/components/ui/Card';

describe('Card', () => {
  it('renders muted and tint surfaces', () => {
    const { getByTestId } = render(
      <>
        <Card testID="m"><Text>a</Text></Card>
        <Card variant="tint" testID="t"><Text>b</Text></Card>
      </>,
    );
    expect(getByTestId('m').props.className).toContain('bg-surface');
    expect(getByTestId('t').props.className).toContain('bg-tint');
  });

  it('renders the raised variant with the hard bottom shadow strip', () => {
    const { getByTestId, getByText } = render(
      <Card variant="raised" padded={false} testID="r"><Text>inside</Text></Card>,
    );
    expect(getByText('inside')).toBeTruthy();
    expect(getByTestId('r').props.className).toContain('bg-raised');
    expect(getByTestId('r').props.className).toContain('pb-1');
  });
});
