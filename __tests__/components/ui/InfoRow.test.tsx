import { render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { InfoList, InfoRow } from '@/components/ui/InfoRow';

describe('InfoRow', () => {
  it('renders label and value with a divider', () => {
    const { getByText, getByTestId } = render(<InfoRow label="Paid" value="1,047 kr" testID="r" />);
    expect(getByText('Paid')).toBeTruthy();
    expect(getByText('1,047 kr').props.className).toContain('font-body-bold');
    expect(getByTestId('r').props.className).toContain('border-b');
  });

  it('supports plain values, no divider and node values', () => {
    const { getByText, getByTestId } = render(
      <>
        <InfoRow label="A" value="x" strong={false} divider={false} testID="a" />
        <InfoRow label="B" value={<Text>node</Text>} />
      </>,
    );
    expect(getByText('x').props.className).not.toContain('font-body-bold');
    expect(getByTestId('a').props.className).not.toContain('border-b');
    expect(getByText('node')).toBeTruthy();
  });

  it('InfoList puts dividers between rows only', () => {
    const { UNSAFE_getAllByProps } = render(<InfoList rows={[{ label: 'A', value: '1' }, { label: 'B', value: '2' }]} />);
    const rows = UNSAFE_getAllByProps({ accessible: true });
    expect(rows[0].props.className).toContain('border-b');
    expect(rows[rows.length - 1].props.className).not.toContain('border-b');
  });
});
