import { render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { StatusBanner } from '@/components/ui/StatusBanner';

describe('StatusBanner', () => {
  it.each(['success', 'danger', 'warning'] as const)('renders the %s tone', (tone) => {
    const { getByText } = render(
      <StatusBanner tone={tone} title="Title" message="Message">
        <Text>extra</Text>
      </StatusBanner>,
    );
    expect(getByText('Title')).toBeTruthy();
    expect(getByText('Message')).toBeTruthy();
    expect(getByText('extra')).toBeTruthy();
  });

  it('can hide the icon and omit the message', () => {
    const { queryByText, toJSON } = render(<StatusBanner tone="success" title="Done" hideIcon />);
    expect(queryByText('Message')).toBeNull();
    expect(toJSON()).not.toBeNull();
  });
});
