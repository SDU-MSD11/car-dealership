import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Accordion } from '@/components/ui/Accordion';

describe('Accordion', () => {
  it('toggles its content', () => {
    const { getByRole, queryByText } = render(
      <Accordion title="Notifications"><Text>content</Text></Accordion>,
    );
    expect(queryByText('content')).toBeNull();
    fireEvent.press(getByRole('button'));
    expect(queryByText('content')).toBeTruthy();
    expect(getByRole('button').props.accessibilityState).toMatchObject({ expanded: true });
    fireEvent.press(getByRole('button'));
    expect(queryByText('content')).toBeNull();
  });

  it('starts open when asked', () => {
    const { getByText } = render(<Accordion title="A" defaultOpen><Text>shown</Text></Accordion>);
    expect(getByText('shown')).toBeTruthy();
  });

  it('can be controlled', () => {
    const onToggle = jest.fn();
    const { getByRole, queryByText } = render(<Accordion title="A" open={false} onToggle={onToggle}><Text>x</Text></Accordion>);
    fireEvent.press(getByRole('button'));
    expect(onToggle).toHaveBeenCalledWith(true);
    expect(queryByText('x')).toBeNull();
  });
});
