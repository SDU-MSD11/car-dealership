import { fireEvent, render } from '@testing-library/react-native';
import { SegmentSlider } from '@/components/ui/SegmentSlider';

const options = [
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
  { value: 'extraLarge', label: 'Extra large' },
] as const;

describe('SegmentSlider', () => {
  it('exposes the selected option and changes on tap', () => {
    const onChange = jest.fn();
    const { getByTestId, getByLabelText } = render(
      <SegmentSlider options={options} value="normal" onChange={onChange} label="Text size" testID="s" />,
    );
    expect(getByTestId('s').props.accessibilityValue).toEqual({ text: 'Normal' });
    fireEvent.press(getByLabelText('Extra large'));
    expect(onChange).toHaveBeenCalledWith('extraLarge');
  });

  it('steps with accessibility actions and clamps at the ends', () => {
    const onChange = jest.fn();
    const { getByTestId, rerender } = render(
      <SegmentSlider options={options} value="normal" onChange={onChange} label="Text size" testID="s" />,
    );
    fireEvent(getByTestId('s'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenCalledWith('large');
    onChange.mockClear();
    fireEvent(getByTestId('s'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).not.toHaveBeenCalled();

    rerender(<SegmentSlider options={options} value="extraLarge" onChange={onChange} label="Text size" testID="s" />);
    fireEvent(getByTestId('s'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('works with two options and unknown values', () => {
    const { getByTestId } = render(
      <SegmentSlider options={options.slice(0, 2)} value={'zzz' as never} onChange={jest.fn()} label="x" testID="s" />,
    );
    expect(getByTestId('s').props.accessibilityValue).toEqual({ text: 'Normal' });
  });
});
