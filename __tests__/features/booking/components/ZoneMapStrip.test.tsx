import { fireEvent, render, screen } from '@testing-library/react-native';
import { ZoneMapStrip } from '@/features/booking';

describe('ZoneMapStrip', () => {
  it('shows the zone and calls onDirections', () => {
    const onDirections = jest.fn();
    render(<ZoneMapStrip zoneName="Zone B" place="Israels Plads" onDirections={onDirections} />);
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
    expect(screen.getByText('Drop-off zone')).toBeTruthy();
    fireEvent.press(screen.getByRole('link', { name: 'Get directions to Zone B' }));
    expect(onDirections).toHaveBeenCalled();
  });

  it('grows with the text instead of clipping it (extra large text)', () => {
    render(<ZoneMapStrip zoneName="Zone B" place="Israels Plads" onDirections={jest.fn()} />);
    const canvas = screen.getByTestId('zone-map-canvas').props.className as string;
    expect(canvas).toContain('min-h-[96px]');
    expect(canvas).not.toMatch(/(^|\s)h-\[96px\]/);
    expect(screen.getByText('Zone B, Israels Plads').props.numberOfLines).toBeUndefined();
  });
});
