import { fireEvent, render, screen } from '@testing-library/react-native';
import { ZoneSheet } from '@/features/booking';

const zones = [
  { id: 'b', name: 'Zone B', place: 'Israels Plads', latitude: 1, longitude: 2 },
  { id: 'c', name: 'Zone C', place: 'Nørrebro', latitude: 1, longitude: 2 },
];

describe('ZoneSheet', () => {
  it('lists the zones, marks the car zone and the selection', () => {
    render(<ZoneSheet visible zones={zones} selectedId="c" pickupZoneId="b" onSelect={jest.fn()} onClose={jest.fn()} />);
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
    expect(screen.getByText('Where the car is parked')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Zone C, Nørrebro' }).props.accessibilityState.selected).toBe(true);
  });

  it('selects a zone', () => {
    const onSelect = jest.fn();
    render(<ZoneSheet visible zones={zones} selectedId="b" pickupZoneId="b" onSelect={onSelect} onClose={jest.fn()} />);
    fireEvent.press(screen.getByRole('button', { name: 'Zone C, Nørrebro' }));
    expect(onSelect).toHaveBeenCalledWith(zones[1]);
  });
});
