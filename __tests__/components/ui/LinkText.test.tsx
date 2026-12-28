import { fireEvent, render } from '@testing-library/react-native';
import { LinkText } from '@/components/ui/LinkText';

describe('LinkText', () => {
  it('renders an underlined link and presses', () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = render(<LinkText onPress={onPress} icon="navigation" variant="small">Get directions</LinkText>);
    expect(getByText('Get directions').props.className).toContain('underline');
    fireEvent.press(getByRole('link'));
    expect(onPress).toHaveBeenCalled();
  });
});
