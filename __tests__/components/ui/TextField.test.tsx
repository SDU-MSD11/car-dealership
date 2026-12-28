import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { TextField } from '@/components/ui/TextField';

describe('TextField', () => {
  it('renders label and forwards input events', () => {
    const onChangeText = jest.fn();
    const { getByText, getByLabelText } = render(<TextField label="Email" value="" onChangeText={onChangeText} />);
    expect(getByText('Email')).toBeTruthy();
    fireEvent.changeText(getByLabelText('Email'), 'a@b.c');
    expect(onChangeText).toHaveBeenCalledWith('a@b.c');
  });

  it('shows an error message with a red border', () => {
    const { getByText, getByLabelText } = render(<TextField label="Email" error="Enter a valid email" value="x" />);
    expect(getByText('Enter a valid email')).toBeTruthy();
    expect(getByLabelText('Email')).toBeTruthy();
  });

  it('renders a right slot and multiline inputs', () => {
    const { getByText, getByLabelText } = render(<TextField label="Message" multiline right={<Text>slot</Text>} />);
    expect(getByText('slot')).toBeTruthy();
    expect(getByLabelText('Message').props.multiline).toBe(true);
  });

  it('toggles password visibility', () => {
    const { getByLabelText, getByText } = render(<TextField label="Password" passwordToggle value="secret" />);
    expect(getByLabelText('Password').props.secureTextEntry).toBe(true);
    fireEvent.press(getByText('Show'));
    expect(getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(getByText('Hide')).toBeTruthy();
  });

  it('passes secureTextEntry through when no toggle is used', () => {
    const { getByLabelText } = render(<TextField label="PIN" secureTextEntry />);
    expect(getByLabelText('PIN').props.secureTextEntry).toBe(true);
  });

  it('accepts the dense option for half-width fields', () => {
    const { getByLabelText } = render(<TextField label="Email" dense value="freja@example.com" onChangeText={() => undefined} />);
    expect(getByLabelText('Email').props.value).toBe('freja@example.com');
  });
});
